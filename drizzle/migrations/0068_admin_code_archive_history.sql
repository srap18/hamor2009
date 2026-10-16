ALTER TABLE public.game_codes ADD COLUMN IF NOT EXISTS archived_at timestamptz;
CREATE INDEX IF NOT EXISTS game_codes_admin_archive_idx ON public.game_codes (archived_at, created_at DESC, id);
CREATE OR REPLACE FUNCTION public.keep_archived_code_disabled() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.archived_at IS NOT NULL THEN NEW.active := false; END IF; RETURN NEW; END $$;
CREATE TRIGGER keep_archived_code_disabled BEFORE INSERT OR UPDATE ON public.game_codes FOR EACH ROW EXECUTE FUNCTION public.keep_archived_code_disabled();
CREATE OR REPLACE FUNCTION public.archive_game_codes(p_actor uuid,p_code uuid,p_used_only boolean,p_reason text,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_count integer; v_result jsonb;
BEGIN
 IF auth.role() <> 'service_role' OR NOT public.admin_allowed(p_actor,'rewards') THEN RAISE EXCEPTION 'غير مصرح لك بهذه العملية'; END IF;
 IF length(trim(p_reason)) NOT BETWEEN 3 AND 200 THEN RAISE EXCEPTION 'اكتب سبب العملية'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text || p_request::text,0));
 SELECT result INTO v_result FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN RETURN v_result; END IF;
 IF NOT p_used_only AND p_code IS NULL THEN RAISE EXCEPTION 'اختر الكود أولًا'; END IF;
 WITH targets AS (SELECT id FROM public.game_codes WHERE archived_at IS NULL AND (p_code IS NULL OR id=p_code) AND (NOT p_used_only OR (max_uses>0 AND uses>=max_uses)) ORDER BY id FOR UPDATE), changed AS (UPDATE public.game_codes g SET active=false,archived_at=now() FROM targets t WHERE g.id=t.id RETURNING g.id) SELECT count(*) INTO v_count FROM changed;
 v_result:=jsonb_build_object('ok',true,'archived',v_count);
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'panel:code:archive',p_request,jsonb_build_object('codeId',p_code,'usedOnly',p_used_only,'reason',p_reason),v_result);
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.archive_game_codes(uuid,uuid,boolean,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.archive_game_codes(uuid,uuid,boolean,text,uuid) TO service_role;