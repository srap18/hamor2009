CREATE OR REPLACE FUNCTION public.code_admin(p_actor uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c jsonb; r jsonb; it jsonb; k text; n numeric; cid uuid; code text;
BEGIN
 IF auth.role()<>'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF NOT public.admin_allowed(p_actor,'rewards') THEN RAISE EXCEPTION 'غير مصرح لك بهذه العملية'; END IF;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request; IF FOUND THEN RETURN r; END IF;
 SELECT data INTO c FROM public.game_catalog WHERE id='original';
 IF p_action='code:create' THEN
  code:=upper(trim(p_payload->>'code'));
  IF code !~ '^[A-Z0-9_-]{3,32}$' THEN RAISE EXCEPTION 'الكود يجب أن يكون من 3 إلى 32 حرفًا إنجليزيًا أو رقمًا'; END IF;
  IF jsonb_typeof(p_payload->'rewards')<>'array' OR jsonb_array_length(p_payload->'rewards') NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'أضف جائزة واحدة على الأقل'; END IF;
  FOR it IN SELECT value FROM jsonb_array_elements(p_payload->'rewards') LOOP
   k:=it->>'key'; n:=(it->>'amount')::numeric;
   IF n IS NULL OR n<1 OR n<>floor(n) OR n>1000000000 THEN RAISE EXCEPTION 'كمية غير صحيحة'; END IF;
   IF it->>'type'='currency' THEN IF k NOT IN ('coins','balance','topaz','ruby','emerald') THEN RAISE EXCEPTION 'عملة غير صحيحة'; END IF;
   ELSIF it->>'type' IN ('crew','weapon','toolbox','bg') THEN IF c->(it->>'type')->k IS NULL OR n>100000 THEN RAISE EXCEPTION 'غرض غير صحيح'; END IF;
   ELSE RAISE EXCEPTION 'نوع جائزة غير صحيح'; END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM public.game_codes WHERE game_codes.code=code_admin.code) THEN RAISE EXCEPTION 'هذا الكود موجود من قبل'; END IF;
  INSERT INTO public.game_codes(code,rewards,max_uses,expires_at,created_by) VALUES(code,p_payload->'rewards',greatest(0,coalesce((p_payload->>'maxUses')::integer,0)),nullif(p_payload->>'expiresAt','')::timestamptz,p_actor) RETURNING id INTO cid;
  r:=jsonb_build_object('ok',true,'codeId',cid);
 ELSIF p_action='code:toggle' THEN
  UPDATE public.game_codes SET active=(p_payload->>'active')::boolean WHERE id=(p_payload->>'codeId')::uuid RETURNING id INTO cid;
  IF cid IS NULL THEN RAISE EXCEPTION 'الكود غير موجود'; END IF; r:='{"ok":true}';
 ELSIF p_action='code:delete' THEN
  DELETE FROM public.game_code_redemptions WHERE code_id=(p_payload->>'codeId')::uuid;
  DELETE FROM public.game_codes WHERE id=(p_payload->>'codeId')::uuid RETURNING id INTO cid;
  IF cid IS NULL THEN RAISE EXCEPTION 'الكود غير موجود'; END IF; r:='{"ok":true}';
 ELSE RAISE EXCEPTION 'عملية غير صحيحة'; END IF;
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'panel:'||p_action,p_request,p_payload,r);
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.code_admin(uuid,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.code_admin(uuid,text,jsonb,uuid) TO service_role;