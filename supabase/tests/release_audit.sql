-- Read-only Hivemind configuration audit. No player rows or secrets are returned.
-- PASS checks the expected configuration, not live API behavior or policy semantics.
WITH expected_tables(name, browser_read) AS (
  VALUES ('public.rooms',true),('public.room_members',true),('public.rounds',true),('public.answers',true),
  ('private.hm_round_uploads_v1',false),('private.hm_playbook_notes_v1',false),('private.hm_room_draft_v1',false)
), expected_functions(signature) AS (
  VALUES ('public.submit_answer(uuid,double precision,double precision,text,text)'),
  ('public.hm_create_room_v1()'),('public.hm_join_room_v1(uuid)'),('public.hm_room_state_v1(uuid)'),
  ('public.hm_reserve_round_v1(uuid,text,text)'),('public.hm_pending_round_v1(uuid)'),
  ('public.hm_upload_allowed_v1(text)'),('public.hm_publish_round_v1(uuid,uuid)'),
  ('public.hm_save_playbook_v1(uuid,uuid,smallint,text)'),('public.hm_playbook_history_v1(uuid)'),
  ('public.hm_get_draft_v1(uuid)'),('public.hm_save_draft_v1(uuid,integer,text[],text[],text[],text)')
), checks AS (
  SELECT 'Table: '||t.name AS check_name,
    coalesce(c.relrowsecurity
      AND NOT has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      AND NOT has_any_column_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,REFERENCES')
      AND NOT has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      AND NOT has_any_column_privilege('authenticated',c.oid,'INSERT,UPDATE,REFERENCES')
      AND CASE WHEN t.browser_read THEN has_table_privilege('authenticated',c.oid,'SELECT')
        ELSE NOT has_table_privilege('authenticated',c.oid,'SELECT') AND NOT has_any_column_privilege('authenticated',c.oid,'SELECT') END,false) AS ok,
    'RLS enabled; expected effective browser privileges' AS detail
  FROM expected_tables t LEFT JOIN pg_catalog.pg_class c ON c.oid=pg_catalog.to_regclass(t.name)
  UNION ALL
  SELECT 'RPC: '||f.signature,
    coalesce(p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE')
      AND NOT has_function_privilege('anon',p.oid,'EXECUTE'),false),
    'SECURITY DEFINER; authenticated execute; no anon execute; config: '||coalesce(array_to_string(p.proconfig,', '),'none')
  FROM expected_functions f LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(f.signature)
  UNION ALL
  SELECT 'Bucket: hivemind-rounds',coalesce((SELECT NOT public AND file_size_limit=5242880
    AND allowed_mime_types @> ARRAY['image/png','image/jpeg','image/webp']::text[]
    AND allowed_mime_types <@ ARRAY['image/png','image/jpeg','image/webp']::text[]
    FROM storage.buckets WHERE id='hivemind-rounds'),false),'Private; 5 MiB; PNG/JPEG/WebP only'
  UNION ALL
  SELECT 'Policy inventory: core tables',
    (SELECT count(*)=4 AND count(*) FILTER (WHERE cmd='SELECT' AND (tablename,policyname) IN (
      ('rooms','rooms_select_members'),('room_members','room_members_select_members'),
      ('rounds','rounds_select_members'),('answers','answers_select_blind')))=4
     FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename IN ('rooms','room_members','rounds','answers')),
    'Exactly four reviewed SELECT policies; inspect their expressions separately'
  UNION ALL
  SELECT 'Policy inventory: screenshot storage',
    coalesce((SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid=pg_catalog.to_regclass('storage.objects')),false)
    AND (SELECT count(*)=2 AND count(*) FILTER (WHERE (policyname,cmd) IN (
      ('hm_round_screenshot_insert_v1','INSERT'),('hm_round_screenshot_select_v1','SELECT')))=2
     FROM pg_catalog.pg_policies WHERE schemaname='storage' AND tablename='objects'),
    'Storage RLS; exactly the two expected policies; review if other buckets were added'
)
SELECT check_name, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS status, detail
FROM checks ORDER BY ok,check_name;
