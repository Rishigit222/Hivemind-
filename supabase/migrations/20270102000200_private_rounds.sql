-- Hivemind: private screenshot rounds. Apply this entire migration once.
-- No existing table grants, room RPCs, or blind-answer policies are changed.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $guard$
DECLARE r regclass;
BEGIN
  FOREACH r IN ARRAY ARRAY['public.rooms'::regclass,'public.room_members'::regclass,'public.rounds'::regclass,'public.answers'::regclass,'storage.objects'::regclass] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE oid=r AND relrowsecurity) THEN
      RAISE EXCEPTION 'RLS must be enabled: %',r;
    END IF;
  END LOOP;
  IF pg_catalog.to_regprocedure('public.hm_room_state_v1(uuid)') IS NULL OR pg_catalog.to_regprocedure('public.submit_answer(uuid,double precision,double precision,text,text)') IS NULL THEN
    RAISE EXCEPTION 'Install the reviewed room and answer RPCs first';
  END IF;
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id='hivemind-rounds' OR name='hivemind-rounds') THEN
    RAISE EXCEPTION 'Screenshot bucket already exists; review before retrying';
  END IF;
  -- Export had no storage policies. Refuse unexpected policies that might grant wider access.
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='storage' AND tablename='objects') THEN
    RAISE EXCEPTION 'Existing storage policies need review before creating the private bucket';
  END IF;
  IF (SELECT count(*) FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename IN ('rooms','room_members','rounds','answers')) <> 4
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='answers' AND policyname='answers_select_blind' AND cmd='SELECT') THEN
    RAISE EXCEPTION 'Existing blind-answer policies differ from reviewed export';
  END IF;
  FOREACH r IN ARRAY ARRAY['public.rooms'::regclass,'public.room_members'::regclass,'public.rounds'::regclass,'public.answers'::regclass] LOOP
    IF pg_catalog.has_table_privilege('authenticated',r::oid,'INSERT,UPDATE,DELETE,TRUNCATE') OR pg_catalog.has_any_column_privilege('authenticated',r::oid,'INSERT,UPDATE')
      OR pg_catalog.has_table_privilege('anon',r::oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') OR pg_catalog.has_any_column_privilege('anon',r::oid,'SELECT,INSERT,UPDATE') THEN
      RAISE EXCEPTION 'Unexpected browser table privileges: %',r;
    END IF;
  END LOOP;
END;
$guard$;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('hivemind-rounds','hivemind-rounds',false,5242880,ARRAY['image/png','image/jpeg','image/webp']);

CREATE TABLE private.hm_round_uploads_v1 (
  room_id uuid PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_id uuid UNIQUE NOT NULL,
  host_id uuid NOT NULL REFERENCES auth.users(id),
  object_path text UNIQUE NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/png','image/jpeg','image/webp')),
  question text NOT NULL CHECK (char_length(btrim(question)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.hm_round_uploads_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.hm_round_uploads_v1 FROM PUBLIC,anon,authenticated;

-- Internal authorization helper. Room must be active, with both members present.
CREATE FUNCTION private.hm_is_active_host_v1(p_room_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.rooms r JOIN public.room_members m ON m.room_id=r.id
    WHERE r.id=p_room_id AND r.status='active' AND r.created_by=auth.uid()
      AND m.user_id=auth.uid() AND m.slot=1
      AND (SELECT count(*) FROM public.room_members mm WHERE mm.room_id=r.id)=2
  );
$$;
REVOKE ALL ON FUNCTION private.hm_is_active_host_v1(uuid) FROM PUBLIC,anon,authenticated;

-- One outstanding reservation per room. Existing reservations must be resumed, not overwritten.
CREATE FUNCTION public.hm_reserve_round_v1(p_room_id uuid,p_question text,p_mime_type text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_round uuid := pg_catalog.gen_random_uuid(); v_ext text; v_path text;
BEGIN
  PERFORM 1 FROM public.rooms WHERE id=p_room_id AND created_by=auth.uid() FOR UPDATE;
  IF NOT FOUND OR NOT private.hm_is_active_host_v1(p_room_id) THEN
    RAISE EXCEPTION 'Active host required' USING ERRCODE='42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.rounds WHERE room_id=p_room_id AND revealed_at IS NULL) THEN
    RAISE EXCEPTION 'Complete the current round first';
  END IF;
  IF EXISTS (SELECT 1 FROM private.hm_round_uploads_v1 WHERE room_id=p_room_id) THEN
    RAISE EXCEPTION 'Resume the existing pending upload first';
  END IF;
  IF (SELECT count(*) FROM public.rounds WHERE room_id=p_room_id)>=30 THEN
    RAISE EXCEPTION 'Room has reached its 30-round limit';
  END IF;
  IF p_question IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_question)) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Question must contain 1 to 500 characters';
  END IF;
  v_ext := CASE p_mime_type WHEN 'image/png' THEN 'png' WHEN 'image/jpeg' THEN 'jpg' WHEN 'image/webp' THEN 'webp' ELSE NULL END;
  IF v_ext IS NULL THEN RAISE EXCEPTION 'Use PNG, JPEG or WebP'; END IF;
  v_path := p_room_id::text || '/' || v_round::text || '.' || v_ext;
  INSERT INTO private.hm_round_uploads_v1(room_id,round_id,host_id,object_path,mime_type,question)
  VALUES(p_room_id,v_round,auth.uid(),v_path,p_mime_type,pg_catalog.btrim(p_question));
  RETURN pg_catalog.jsonb_build_object('id',v_round,'path',v_path,'mime_type',p_mime_type,'question',pg_catalog.btrim(p_question),'uploaded',false);
END;
$$;

CREATE FUNCTION public.hm_pending_round_v1(p_room_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_result jsonb;
BEGIN
  IF NOT private.hm_is_active_host_v1(p_room_id) THEN
    RAISE EXCEPTION 'Active host required' USING ERRCODE='42501';
  END IF;
  SELECT pg_catalog.jsonb_build_object('id',u.round_id,'path',u.object_path,'mime_type',u.mime_type,'question',u.question,'uploaded',EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='hivemind-rounds' AND o.name=u.object_path))
  INTO v_result FROM private.hm_round_uploads_v1 u WHERE u.room_id=p_room_id AND u.host_id=auth.uid();
  RETURN v_result;
END;
$$;

-- Exposed only as a boolean for the INSERT policy. Never returns a reservation or another player's data.
CREATE FUNCTION public.hm_upload_allowed_v1(p_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM private.hm_round_uploads_v1 u
    WHERE u.object_path=p_path AND u.host_id=auth.uid() AND private.hm_is_active_host_v1(u.room_id)
  );
$$;

CREATE FUNCTION public.hm_publish_round_v1(p_room_id uuid,p_round_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_upload private.hm_round_uploads_v1%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.rooms WHERE id=p_room_id AND created_by=auth.uid() FOR UPDATE;
  IF NOT FOUND OR NOT private.hm_is_active_host_v1(p_room_id) THEN
    RAISE EXCEPTION 'Active host required' USING ERRCODE='42501';
  END IF;
  -- Idempotent response if publication succeeded but the response was lost.
  IF EXISTS (SELECT 1 FROM public.rounds WHERE id=p_round_id AND room_id=p_room_id) THEN RETURN p_round_id; END IF;
  SELECT * INTO v_upload FROM private.hm_round_uploads_v1 WHERE room_id=p_room_id AND round_id=p_round_id AND host_id=auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Upload reservation unavailable'; END IF;
  IF EXISTS (SELECT 1 FROM public.rounds WHERE room_id=p_room_id AND revealed_at IS NULL) THEN
    RAISE EXCEPTION 'Complete the current round first';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='hivemind-rounds' AND o.name=v_upload.object_path) THEN
    RAISE EXCEPTION 'Screenshot has not been uploaded';
  END IF;
  INSERT INTO public.rounds(id,room_id,screenshot_path,question)
  VALUES(v_upload.round_id,p_room_id,v_upload.object_path,v_upload.question);
  DELETE FROM private.hm_round_uploads_v1 WHERE room_id=p_room_id;
  RETURN p_round_id;
END;
$$;

REVOKE ALL ON FUNCTION public.hm_reserve_round_v1(uuid,text,text),public.hm_pending_round_v1(uuid),public.hm_upload_allowed_v1(text),public.hm_publish_round_v1(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hm_reserve_round_v1(uuid,text,text),public.hm_pending_round_v1(uuid),public.hm_upload_allowed_v1(text),public.hm_publish_round_v1(uuid,uuid) TO authenticated;

CREATE POLICY hm_round_screenshot_insert_v1 ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id='hivemind-rounds' AND public.hm_upload_allowed_v1(name));
CREATE POLICY hm_round_screenshot_select_v1 ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='hivemind-rounds' AND EXISTS (
  SELECT 1 FROM public.rounds q JOIN public.room_members m ON m.room_id=q.room_id
  WHERE q.screenshot_path=storage.objects.name AND m.user_id=(SELECT auth.uid())
));
-- Deliberately no browser UPDATE or DELETE policy; screenshots are immutable once uploaded.

DO $verify$
DECLARE fn regprocedure;
BEGIN
  FOREACH fn IN ARRAY ARRAY['public.hm_reserve_round_v1(uuid,text,text)'::regprocedure,'public.hm_pending_round_v1(uuid)'::regprocedure,'public.hm_upload_allowed_v1(text)'::regprocedure,'public.hm_publish_round_v1(uuid,uuid)'::regprocedure] LOOP
    IF pg_catalog.has_function_privilege('anon',fn::oid,'EXECUTE') OR NOT pg_catalog.has_function_privilege('authenticated',fn::oid,'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected function privileges: %',fn;
    END IF;
  END LOOP;
  IF pg_catalog.has_table_privilege('authenticated','private.hm_round_uploads_v1','SELECT,INSERT,UPDATE,DELETE') OR pg_catalog.has_table_privilege('anon','private.hm_round_uploads_v1','SELECT,INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'Reservation table must be private'; END IF;
END;
$verify$;
COMMIT;
SELECT id,public AS is_public,file_size_limit,allowed_mime_types FROM storage.buckets WHERE id='hivemind-rounds';
