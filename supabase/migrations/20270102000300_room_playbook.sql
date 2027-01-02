-- Hivemind room playbook. Apply once, after private rounds migration.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
BEGIN
  IF pg_catalog.to_regprocedure('public.hm_room_state_v1(uuid)') IS NULL
     OR pg_catalog.to_regprocedure('public.hm_publish_round_v1(uuid,uuid)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='answers' AND policyname='answers_select_blind') THEN
    RAISE EXCEPTION 'Install the reviewed room and private-round migrations first';
  END IF;
END $$;

CREATE TABLE private.hm_playbook_notes_v1 (
  room_id uuid NOT NULL,
  round_id uuid NOT NULL,
  author_id uuid NOT NULL,
  selected_slot smallint NOT NULL CHECK (selected_slot IN (1,2)),
  note text NOT NULL CHECK (char_length(btrim(note)) BETWEEN 1 AND 500),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (round_id, author_id),
  FOREIGN KEY (round_id,room_id) REFERENCES public.rounds(id,room_id) ON DELETE CASCADE,
  FOREIGN KEY (room_id,author_id) REFERENCES public.room_members(room_id,user_id) ON DELETE CASCADE
);
ALTER TABLE private.hm_playbook_notes_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.hm_playbook_notes_v1 FROM PUBLIC,anon,authenticated;

-- Caller can create or update only their own note, and only for an already revealed round.
CREATE FUNCTION public.hm_save_playbook_v1(p_room_id uuid,p_round_id uuid,p_selected_slot smallint,p_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.room_members m JOIN public.rooms r ON r.id=m.room_id WHERE m.room_id=p_room_id AND m.user_id=v_uid AND r.status='active') THEN
    RAISE EXCEPTION 'Active room membership required' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rounds q WHERE q.id=p_round_id AND q.room_id=p_room_id AND q.revealed_at IS NOT NULL) OR
    (SELECT count(*) FROM public.answers a WHERE a.round_id=p_round_id AND a.room_id=p_room_id) <> 2 THEN
    RAISE EXCEPTION 'Revealed round required' USING ERRCODE='42501';
  END IF;
  IF p_selected_slot IS NULL OR p_selected_slot NOT IN (1,2) OR NOT EXISTS (
    SELECT 1 FROM public.answers a JOIN public.room_members m ON m.room_id=a.room_id AND m.user_id=a.user_id
    WHERE a.round_id=p_round_id AND a.room_id=p_room_id AND m.slot=p_selected_slot) THEN
    RAISE EXCEPTION 'Choose one of the revealed calls';
  END IF;
  IF p_note IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_note)) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Note must contain 1 to 500 characters';
  END IF;
  INSERT INTO private.hm_playbook_notes_v1(room_id,round_id,author_id,selected_slot,note)
  VALUES(p_room_id,p_round_id,v_uid,p_selected_slot,pg_catalog.btrim(p_note))
  ON CONFLICT(round_id,author_id) DO UPDATE SET selected_slot=excluded.selected_slot,note=excluded.note,updated_at=now();
END $$;

-- Room-only history: never return an unrevealed round, and never return unrelated rooms.
CREATE FUNCTION public.hm_playbook_history_v1(p_room_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid := auth.uid(); v_result jsonb;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.room_members m WHERE m.room_id=p_room_id AND m.user_id=v_uid) THEN
    RAISE EXCEPTION 'Room membership required' USING ERRCODE='42501';
  END IF;
  SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id',q.id,'question',q.question,'revealed_at',q.revealed_at,
      'calls',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('slot',m.slot,'action',a.action,'reason',a.reason) ORDER BY m.slot),'[]'::jsonb)
        FROM public.answers a JOIN public.room_members m ON m.room_id=a.room_id AND m.user_id=a.user_id WHERE a.round_id=q.id AND a.room_id=q.room_id),
      'notes',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('slot',m.slot,'selected_slot',n.selected_slot,'note',n.note,'own',n.author_id=v_uid) ORDER BY m.slot),'[]'::jsonb)
        FROM private.hm_playbook_notes_v1 n JOIN public.room_members m ON m.room_id=n.room_id AND m.user_id=n.author_id WHERE n.round_id=q.id AND n.room_id=q.room_id)
    ) ORDER BY q.revealed_at DESC,q.id DESC),'[]'::jsonb) INTO v_result
  FROM (SELECT * FROM public.rounds r WHERE r.room_id=p_room_id AND r.revealed_at IS NOT NULL
        AND (SELECT count(*) FROM public.answers a WHERE a.round_id=r.id AND a.room_id=r.room_id)=2
        ORDER BY r.revealed_at DESC,r.id DESC LIMIT 30) q;
  RETURN v_result;
END $$;

REVOKE ALL ON FUNCTION public.hm_save_playbook_v1(uuid,uuid,smallint,text),public.hm_playbook_history_v1(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hm_save_playbook_v1(uuid,uuid,smallint,text),public.hm_playbook_history_v1(uuid) TO authenticated;
DO $$
DECLARE f regprocedure;
BEGIN
  FOREACH f IN ARRAY ARRAY['public.hm_save_playbook_v1(uuid,uuid,smallint,text)'::regprocedure,'public.hm_playbook_history_v1(uuid)'::regprocedure] LOOP
    IF pg_catalog.has_function_privilege('anon',f::oid,'EXECUTE') OR NOT pg_catalog.has_function_privilege('authenticated',f::oid,'EXECUTE') THEN RAISE EXCEPTION 'Unexpected playbook permissions'; END IF;
  END LOOP;
  IF pg_catalog.has_table_privilege('authenticated','private.hm_playbook_notes_v1','SELECT,INSERT,UPDATE,DELETE') OR pg_catalog.has_table_privilege('anon','private.hm_playbook_notes_v1','SELECT,INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'Unexpected direct note privileges'; END IF;
END $$;
COMMIT;
SELECT p.proname AS function_name,p.prosecdef AS security_definer,
pg_catalog.has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN ('hm_save_playbook_v1','hm_playbook_history_v1') ORDER BY p.proname;
