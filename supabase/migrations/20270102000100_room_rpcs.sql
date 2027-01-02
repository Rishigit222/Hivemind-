-- Hivemind room RPC migration. Apply the entire file as one query.
-- Based on the reviewed dry run; creates only three new functions and their grants.
-- No existing tables, RLS policies, functions or player records are changed.
-- Existing RPC names cause the preflight to abort rather than overwrite anything.
BEGIN;
-- Hivemind room RPC preflight, based on the exported database contract.
-- No existing tables, policies, functions or records will be modified.
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $guard$
DECLARE
  relation regclass;
  fn regprocedure;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'public.rooms'::regclass, 'public.room_members'::regclass,
    'public.rounds'::regclass, 'public.answers'::regclass
  ] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class c
      WHERE c.oid = relation AND c.relrowsecurity) THEN
      RAISE EXCEPTION 'RLS is not enabled on %', relation;
    END IF;
    IF NOT pg_catalog.has_table_privilege('authenticated', relation::oid, 'SELECT')
      OR pg_catalog.has_table_privilege('authenticated', relation::oid, 'INSERT, UPDATE, DELETE, TRUNCATE')
      OR pg_catalog.has_any_column_privilege('authenticated', relation::oid, 'INSERT, UPDATE')
      OR pg_catalog.has_table_privilege('anon', relation::oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
      OR pg_catalog.has_any_column_privilege('anon', relation::oid, 'SELECT, INSERT, UPDATE') THEN
      RAISE EXCEPTION 'Unexpected effective browser privileges on %', relation;
    END IF;
  END LOOP;

  -- Policy names match the supplied export. This is a drift check, not a full RLS test.
  IF (SELECT count(*) FROM pg_catalog.pg_policies p
      WHERE p.schemaname = 'public'
        AND p.tablename IN ('rooms','room_members','rounds','answers')) <> 4
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies p WHERE p.schemaname='public' AND p.tablename='rooms' AND p.policyname='rooms_select_members' AND p.cmd='SELECT')
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies p WHERE p.schemaname='public' AND p.tablename='room_members' AND p.policyname='room_members_select_members' AND p.cmd='SELECT')
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies p WHERE p.schemaname='public' AND p.tablename='rounds' AND p.policyname='rounds_select_members' AND p.cmd='SELECT')
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies p WHERE p.schemaname='public' AND p.tablename='answers' AND p.policyname='answers_select_blind' AND p.cmd='SELECT') THEN
    RAISE EXCEPTION 'Existing policy names or counts differ from the reviewed export';
  END IF;

  fn := pg_catalog.to_regprocedure('public.submit_answer(uuid,double precision,double precision,text,text)');
  IF fn IS NULL OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p WHERE p.oid=fn::oid AND p.prosecdef)
    OR NOT pg_catalog.has_function_privilege('authenticated',fn::oid,'EXECUTE') THEN
    RAISE EXCEPTION 'Existing submit_answer contract differs from export';
  END IF;
  IF pg_catalog.to_regprocedure('private.is_room_member(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Existing membership helper is missing';
  END IF;
  IF pg_catalog.to_regprocedure('public.hm_create_room_v1()') IS NOT NULL
    OR pg_catalog.to_regprocedure('public.hm_join_room_v1(uuid)') IS NOT NULL
    OR pg_catalog.to_regprocedure('public.hm_room_state_v1(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'Room RPCs already exist; do not overwrite them';
  END IF;
END;
$guard$;
-- The existing UNIQUE(room_id,slot), PRIMARY KEY(room_id,user_id)
-- and slot CHECK already enforce the two-player invariant.
-- No additional constraints or changes to existing table grants are necessary.

CREATE FUNCTION public.hm_create_room_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $room$
DECLARE
  caller uuid := auth.uid();
  rid uuid := pg_catalog.gen_random_uuid();
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  INSERT INTO public.rooms(id,created_by,status) VALUES(rid,caller,'waiting');
  INSERT INTO public.room_members(room_id,user_id,slot) VALUES(rid,caller,1);
  RETURN rid;
END;
$room$;

CREATE FUNCTION public.hm_join_room_v1(p_room_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $room$
DECLARE
  caller uuid := auth.uid();
  host_id uuid;
  room_status text;
BEGIN
  IF caller IS NULL OR p_room_id IS NULL THEN
    RAISE EXCEPTION 'Room unavailable' USING ERRCODE='42501';
  END IF;
  -- Serialize simultaneous join attempts using the room row lock.
  SELECT r.created_by,r.status INTO host_id,room_status
  FROM public.rooms r WHERE r.id=p_room_id AND r.status IN ('waiting','active')
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room unavailable' USING ERRCODE='42501';
  END IF;
  -- An existing member can safely reopen their room.
  IF EXISTS (SELECT 1 FROM public.room_members m WHERE m.room_id=p_room_id AND m.user_id=caller) THEN
    RETURN p_room_id;
  END IF;
  IF room_status <> 'waiting'
    OR NOT EXISTS (SELECT 1 FROM public.room_members m WHERE m.room_id=p_room_id AND m.user_id=host_id AND m.slot=1)
    OR EXISTS (SELECT 1 FROM public.room_members m WHERE m.room_id=p_room_id AND m.slot=2) THEN
    RAISE EXCEPTION 'Room unavailable' USING ERRCODE='42501';
  END IF;
  INSERT INTO public.room_members(room_id,user_id,slot) VALUES(p_room_id,caller,2);
  UPDATE public.rooms SET status='active' WHERE id=p_room_id;
  RETURN p_room_id;
END;
$room$;

CREATE FUNCTION public.hm_room_state_v1(p_room_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $room$
DECLARE
  caller uuid := auth.uid();
  my_slot integer;
  member_count integer;
  result_round jsonb;
BEGIN
  IF caller IS NULL OR p_room_id IS NULL THEN
    RAISE EXCEPTION 'Room unavailable' USING ERRCODE='42501';
  END IF;
  SELECT m.slot INTO my_slot FROM public.room_members m
  JOIN public.rooms r ON r.id=m.room_id
  WHERE m.room_id=p_room_id AND m.user_id=caller AND r.status IN ('waiting','active');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room unavailable' USING ERRCODE='42501';
  END IF;
  SELECT count(*)::integer INTO member_count FROM public.room_members m WHERE m.room_id=p_room_id;
  -- Only return the caller's own submitted flag. Never return answer contents.
  SELECT pg_catalog.jsonb_build_object(
    'id',q.id,'screenshot_path',q.screenshot_path,'question',q.question,
    'revealed_at',q.revealed_at,'own_submitted',EXISTS(
      SELECT 1 FROM public.answers a WHERE a.round_id=q.id AND a.user_id=caller
    )) INTO result_round
  FROM public.rounds q WHERE q.room_id=p_room_id
  ORDER BY (q.revealed_at IS NULL) DESC,q.created_at DESC,q.id DESC LIMIT 1;
  RETURN pg_catalog.jsonb_build_object('room_id',p_room_id,'slot',my_slot,
    'member_count',member_count,'round',result_round);
END;
$room$;

-- Narrow execution privileges for each new definer function.
REVOKE ALL ON FUNCTION public.hm_create_room_v1() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.hm_join_room_v1(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.hm_room_state_v1(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hm_create_room_v1(),public.hm_join_room_v1(uuid),public.hm_room_state_v1(uuid) TO authenticated;

DO $check$
DECLARE fn regprocedure;
BEGIN
  FOREACH fn IN ARRAY ARRAY['public.hm_create_room_v1()'::regprocedure,
    'public.hm_join_room_v1(uuid)'::regprocedure,'public.hm_room_state_v1(uuid)'::regprocedure] LOOP
    IF pg_catalog.has_function_privilege('anon',fn::oid,'EXECUTE')
      OR NOT pg_catalog.has_function_privilege('authenticated',fn::oid,'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected execute privilege for %',fn;
    END IF;
  END LOOP;
END;
$check$;

COMMIT;

-- Read-only verification of the installed functions and effective privileges.
SELECT p.proname AS function_name,
       p.prosecdef AS security_definer,
       pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute,
       pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
AND p.oid IN (
  pg_catalog.to_regprocedure('public.hm_create_room_v1()')::oid,
  pg_catalog.to_regprocedure('public.hm_join_room_v1(uuid)')::oid,
  pg_catalog.to_regprocedure('public.hm_room_state_v1(uuid)')::oid
)
ORDER BY p.proname;
