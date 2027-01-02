-- Shared room draft planner. Apply after the room/playbook migrations.
-- No changes to existing answer, storage, or membership policies.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
BEGIN
  IF pg_catalog.to_regprocedure('public.hm_room_state_v1(uuid)') IS NULL
     OR pg_catalog.to_regprocedure('public.hm_playbook_history_v1(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Apply the previous Hivemind migrations first';
  END IF;
END $$;
CREATE TABLE private.hm_room_draft_v1 (
  room_id uuid PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  blue text[] NOT NULL CHECK (pg_catalog.cardinality(blue)=5),
  red text[] NOT NULL CHECK (pg_catalog.cardinality(red)=5),
  bans text[] NOT NULL CHECK (pg_catalog.cardinality(bans)=10),
  note text NOT NULL CHECK (pg_catalog.char_length(note)<=500),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.hm_room_draft_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.hm_room_draft_v1 FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.hm_get_draft_v1(p_room_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid:=auth.uid(); v_result jsonb;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.room_members m JOIN public.rooms r ON r.id=m.room_id
    WHERE m.room_id=p_room_id AND m.user_id=v_uid AND r.status='active'
  ) THEN RAISE EXCEPTION 'Active room membership required' USING ERRCODE='42501'; END IF;
  SELECT pg_catalog.jsonb_build_object('revision',d.revision,'blue',d.blue,'red',d.red,'bans',d.bans,'note',d.note)
  INTO v_result FROM private.hm_room_draft_v1 d WHERE d.room_id=p_room_id;
  RETURN coalesce(v_result,pg_catalog.jsonb_build_object('revision',0,'blue',pg_catalog.array_fill(''::text,ARRAY[5]),'red',pg_catalog.array_fill(''::text,ARRAY[5]),'bans',pg_catalog.array_fill(''::text,ARRAY[10]),'note',''));
END $$;

CREATE FUNCTION public.hm_save_draft_v1(p_room_id uuid,p_revision integer,p_blue text[],p_red text[],p_bans text[],p_note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid:=auth.uid(); v_room uuid; v_revision integer; v_blue text[]; v_red text[]; v_bans text[];
BEGIN
  -- Serialize host saves and verify membership against the locked room.
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT r.id INTO v_room FROM public.rooms r JOIN public.room_members m ON m.room_id=r.id WHERE r.id=p_room_id AND r.status='active' AND m.user_id=v_uid AND m.slot=1 FOR UPDATE OF r;
  IF v_room IS NULL THEN
    RAISE EXCEPTION 'Only the active room host can save a draft' USING ERRCODE='42501';
  END IF;
  IF p_revision IS NULL OR p_revision<0 OR p_blue IS NULL OR p_red IS NULL OR p_bans IS NULL
     OR pg_catalog.array_ndims(p_blue) IS DISTINCT FROM 1 OR pg_catalog.array_ndims(p_red) IS DISTINCT FROM 1 OR pg_catalog.array_ndims(p_bans) IS DISTINCT FROM 1
     OR pg_catalog.cardinality(p_blue)<>5 OR pg_catalog.cardinality(p_red)<>5 OR pg_catalog.cardinality(p_bans)<>10
     OR p_note IS NULL OR pg_catalog.char_length(p_note)>500 THEN RAISE EXCEPTION 'Invalid draft fields'; END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.unnest(p_blue||p_red||p_bans) AS x(name) WHERE name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(name))>40 OR name ~ '[[:cntrl:]]') THEN
    RAISE EXCEPTION 'Champion names must be single-line text of up to 40 characters';
  END IF;
  SELECT pg_catalog.array_agg(pg_catalog.btrim(name) ORDER BY pos) INTO v_blue FROM pg_catalog.unnest(p_blue) WITH ORDINALITY AS x(name,pos);
  SELECT pg_catalog.array_agg(pg_catalog.btrim(name) ORDER BY pos) INTO v_red FROM pg_catalog.unnest(p_red) WITH ORDINALITY AS x(name,pos);
  SELECT pg_catalog.array_agg(pg_catalog.btrim(name) ORDER BY pos) INTO v_bans FROM pg_catalog.unnest(p_bans) WITH ORDINALITY AS x(name,pos);
  -- Standard planning mode: a champion cannot be picked or banned twice.
  IF EXISTS (SELECT pg_catalog.lower(name) FROM pg_catalog.unnest(v_blue||v_red||v_bans) AS x(name) WHERE name<>'' GROUP BY pg_catalog.lower(name) HAVING count(*)>1) THEN
    RAISE EXCEPTION 'Duplicate champion in picks or bans';
  END IF;
  SELECT d.revision INTO v_revision FROM private.hm_room_draft_v1 d WHERE d.room_id=p_room_id;
  IF coalesce(v_revision,0)<>p_revision THEN RAISE EXCEPTION 'Draft changed in another tab. Reload the saved plan before editing.' USING ERRCODE='40001'; END IF;
  INSERT INTO private.hm_room_draft_v1(room_id,revision,blue,red,bans,note)
  VALUES(p_room_id,p_revision+1,v_blue,v_red,v_bans,pg_catalog.btrim(p_note))
  ON CONFLICT(room_id) DO UPDATE SET revision=excluded.revision,blue=excluded.blue,red=excluded.red,bans=excluded.bans,note=excluded.note,updated_at=now();
  RETURN pg_catalog.jsonb_build_object('revision',p_revision+1,'blue',v_blue,'red',v_red,'bans',v_bans,'note',pg_catalog.btrim(p_note));
END $$;
REVOKE ALL ON FUNCTION public.hm_get_draft_v1(uuid), public.hm_save_draft_v1(uuid,integer,text[],text[],text[],text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hm_get_draft_v1(uuid), public.hm_save_draft_v1(uuid,integer,text[],text[],text[],text) TO authenticated;
DO $$
DECLARE f regprocedure;
BEGIN
  FOREACH f IN ARRAY ARRAY['public.hm_get_draft_v1(uuid)'::regprocedure,'public.hm_save_draft_v1(uuid,integer,text[],text[],text[],text)'::regprocedure] LOOP
    IF pg_catalog.has_function_privilege('anon',f::oid,'EXECUTE') OR NOT pg_catalog.has_function_privilege('authenticated',f::oid,'EXECUTE') THEN RAISE EXCEPTION 'Unexpected draft RPC permissions'; END IF;
  END LOOP;
  IF pg_catalog.has_table_privilege('authenticated','private.hm_room_draft_v1','SELECT,INSERT,UPDATE,DELETE') OR pg_catalog.has_table_privilege('anon','private.hm_room_draft_v1','SELECT,INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'Unexpected direct draft permissions'; END IF;
END $$;
COMMIT;
SELECT p.proname AS function_name,p.prosecdef AS security_definer,
pg_catalog.has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN ('hm_get_draft_v1','hm_save_draft_v1') ORDER BY p.proname;
