CREATE OR REPLACE FUNCTION public.open_lucky_box(p_actor uuid, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE cfg jsonb; c jsonb; s jsonb; r jsonb; it jsonb; k text; n numeric; bucket text; roll double precision; tier text; rewards jsonb; bal numeric;
BEGIN
 IF auth.role()<>'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request; IF FOUND THEN RETURN r; END IF;
 SELECT data INTO cfg FROM public.game_catalog WHERE id='luckyBox' FOR SHARE;
 IF cfg IS NULL OR coalesce((cfg->>'enabled')::boolean,false) IS NOT TRUE THEN RETURN jsonb_build_object('ok',false,'error','صندوق الحظ مقفل حاليًا'); END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['common','rare','epic','legendary','mythic']) t WHERE jsonb_array_length(coalesce(cfg->'tiers'->t,'[]'))=0) THEN RETURN jsonb_build_object('ok',false,'error','صندوق الحظ مقفل حاليًا'); END IF;
 SELECT data INTO c FROM public.game_catalog WHERE id='original';
 INSERT INTO public.player_games(user_id,state) VALUES(p_actor,c->'initial') ON CONFLICT DO NOTHING;
 SELECT state INTO s FROM public.player_games WHERE user_id=p_actor AND NOT banned FOR UPDATE;
 IF s IS NULL THEN RETURN jsonb_build_object('ok',false,'error','الحساب موقوف'); END IF;
 bal:=public.admin_currency_value(s,'balance');
 IF bal<1 THEN RETURN jsonb_build_object('ok',false,'error','رصيدك غير كافٍ — تحتاج 1 رصيد'); END IF;
 s:=public.admin_currency_set(s,'balance',bal-1);
 roll:=random()*100;
 tier:=CASE WHEN roll<55 THEN 'common' WHEN roll<83 THEN 'rare' WHEN roll<95 THEN 'epic' WHEN roll<99.5 THEN 'legendary' ELSE 'mythic' END;
 rewards:=cfg->'tiers'->tier;
 FOR it IN SELECT value FROM jsonb_array_elements(rewards) LOOP
  k:=it->>'key'; n:=(it->>'amount')::numeric;
  IF it->>'type'='currency' THEN
   s:=public.admin_currency_set(s,k,least(1000000000,public.admin_currency_value(s,k)+n));
  ELSE
   bucket:=CASE it->>'type' WHEN 'crew' THEN 'crew' WHEN 'weapon' THEN 'weapons' WHEN 'toolbox' THEN 'repairItems' WHEN 'bg' THEN 'bgInventory' END;
   IF bucket IS NOT NULL THEN s:=s||jsonb_build_object(bucket,coalesce(s->bucket,'{}')||jsonb_build_object(k,least(100000,coalesce((s->bucket->>k)::numeric,0)+n))); END IF;
  END IF;
 END LOOP;
 UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_actor;
 r:=jsonb_build_object('ok',true,'tier',tier,'rewards',rewards,'state',s);
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'openLuckyBox',p_request,jsonb_build_object('price',1,'tier',tier),jsonb_build_object('ok',true,'tier',tier,'rewards',rewards));
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.open_lucky_box(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_lucky_box(uuid,uuid) TO service_role;