CREATE TABLE public.game_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  rewards jsonb NOT NULL,
  max_uses integer NOT NULL DEFAULT 0,
  uses integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_codes TO authenticated;
GRANT ALL ON public.game_codes TO service_role;
ALTER TABLE public.game_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY codes_admin_read ON public.game_codes FOR SELECT TO authenticated USING (public.admin_allowed(auth.uid(),'rewards'));

CREATE TABLE public.game_code_redemptions (
  code_id uuid NOT NULL REFERENCES public.game_codes(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (code_id, player_id)
);
GRANT SELECT ON public.game_code_redemptions TO authenticated;
GRANT ALL ON public.game_code_redemptions TO service_role;
ALTER TABLE public.game_code_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY code_redemptions_read ON public.game_code_redemptions FOR SELECT TO authenticated USING (player_id=auth.uid() OR public.admin_allowed(auth.uid(),'rewards'));

CREATE TABLE public.game_code_attempts (
  player_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX game_code_attempts_idx ON public.game_code_attempts(player_id, created_at);
GRANT ALL ON public.game_code_attempts TO service_role;
ALTER TABLE public.game_code_attempts ENABLE ROW LEVEL SECURITY;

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
 ELSE RAISE EXCEPTION 'عملية غير صحيحة'; END IF;
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'panel:'||p_action,p_request,p_payload,r);
 RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.redeem_game_code(p_actor uuid, p_code text, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c jsonb; s jsonb; r jsonb; g public.game_codes%ROWTYPE; it jsonb; k text; n numeric; bucket text; ok boolean;
BEGIN
 IF auth.role()<>'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request; IF FOUND THEN RETURN r; END IF;
 IF (SELECT count(*) FROM public.game_code_attempts WHERE player_id=p_actor AND created_at>now()-interval '10 minutes')>=10 THEN RETURN jsonb_build_object('ok',false,'error','محاولات كثيرة؛ انتظر قليلاً ثم حاول'); END IF;
 INSERT INTO public.game_code_attempts(player_id) VALUES(p_actor);
 SELECT * INTO g FROM public.game_codes WHERE code=upper(trim(p_code)) FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','الكود غير صحيح'); END IF;
 IF NOT g.active THEN RETURN jsonb_build_object('ok',false,'error','هذا الكود معطل'); END IF;
 IF g.expires_at IS NOT NULL AND g.expires_at<=now() THEN RETURN jsonb_build_object('ok',false,'error','انتهت صلاحية الكود'); END IF;
 IF g.max_uses>0 AND g.uses>=g.max_uses THEN RETURN jsonb_build_object('ok',false,'error','تم استخدام الكود كاملاً'); END IF;
 IF EXISTS(SELECT 1 FROM public.game_code_redemptions WHERE code_id=g.id AND player_id=p_actor) THEN RETURN jsonb_build_object('ok',false,'error','لقد استخدمت هذا الكود من قبل'); END IF;
 SELECT data INTO c FROM public.game_catalog WHERE id='original';
 INSERT INTO public.player_games(user_id,state) VALUES(p_actor,c->'initial') ON CONFLICT DO NOTHING;
 SELECT state INTO s FROM public.player_games WHERE user_id=p_actor AND NOT banned FOR UPDATE;
 IF s IS NULL THEN RETURN jsonb_build_object('ok',false,'error','الحساب موقوف'); END IF;
 FOR it IN SELECT value FROM jsonb_array_elements(g.rewards) LOOP
  k:=it->>'key'; n:=(it->>'amount')::numeric;
  IF it->>'type'='currency' THEN
   s:=public.admin_currency_set(s,k,least(1000000000,public.admin_currency_value(s,k)+n));
  ELSE
   bucket:=CASE it->>'type' WHEN 'crew' THEN 'crew' WHEN 'weapon' THEN 'weapons' WHEN 'toolbox' THEN 'repairItems' WHEN 'bg' THEN 'bgInventory' END;
   s:=s||jsonb_build_object(bucket,coalesce(s->bucket,'{}')||jsonb_build_object(k,least(100000,coalesce((s->bucket->>k)::numeric,0)+n)));
  END IF;
 END LOOP;
 UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_actor;
 UPDATE public.game_codes SET uses=uses+1 WHERE id=g.id;
 INSERT INTO public.game_code_redemptions(code_id,player_id) VALUES(g.id,p_actor);
 r:=jsonb_build_object('ok',true,'rewards',g.rewards,'state',s);
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'redeemCode',p_request,jsonb_build_object('code',g.code),jsonb_build_object('ok',true,'rewards',g.rewards));
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.code_admin(uuid,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.redeem_game_code(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.code_admin(uuid,text,jsonb,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.redeem_game_code(uuid,text,uuid) TO service_role;