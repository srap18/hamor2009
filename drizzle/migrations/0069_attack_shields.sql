CREATE OR REPLACE FUNCTION public.game_shield(p_actor uuid, p_action text, p_key text, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s jsonb; r jsonb; inv jsonb; qty integer; cur text; cost numeric; dur numeric; ts numeric:=floor(extract(epoch FROM now())*1000); until_ms numeric;
BEGIN
 IF auth.role()<>'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF p_key NOT IN ('shield_12h','shield_24h','shield_48h') OR p_action NOT IN ('buyShield','useShield') THEN RAISE EXCEPTION 'Invalid item'; END IF;
 SELECT state INTO s FROM public.player_games WHERE user_id=p_actor AND NOT banned FOR UPDATE;
 IF s IS NULL THEN RAISE EXCEPTION 'Account suspended'; END IF;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN RETURN r; END IF;
 inv:=coalesce(s->'shields','{}'); qty:=coalesce((inv->>p_key)::integer,0);
 IF p_action='buyShield' THEN
  cur:=CASE WHEN p_key='shield_12h' THEN 'coins' ELSE 'balance' END;
  cost:=CASE p_key WHEN 'shield_12h' THEN 1000000 WHEN 'shield_24h' THEN 3 ELSE 5 END;
  IF coalesce((s->>cur)::numeric,0)<cost THEN RAISE EXCEPTION 'Insufficient'; END IF;
  s:=s||jsonb_build_object(cur,(s->>cur)::numeric-cost,'shields',inv||jsonb_build_object(p_key,qty+1));
  r:=jsonb_build_object('qty',qty+1,'currency',cur,'cost',cost);
 ELSE
  IF qty<1 THEN RAISE EXCEPTION 'Missing shield'; END IF;
  dur:=CASE p_key WHEN 'shield_12h' THEN 43200000 WHEN 'shield_24h' THEN 86400000 ELSE 172800000 END;
  until_ms:=greatest(ts,coalesce((s->>'shieldUntil')::numeric,0))+dur;
  s:=s||jsonb_build_object('shields',inv||jsonb_build_object(p_key,qty-1),'shieldUntil',until_ms);
  r:=jsonb_build_object('qty',qty-1,'shieldUntil',until_ms);
 END IF;
 UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_actor;
 r:=r||jsonb_build_object('state',s);
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,p_action,p_request,jsonb_build_object('itemKey',p_key),r);
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.game_shield(uuid,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.game_shield(uuid,text,text,uuid) TO service_role;

DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure);
 IF position('Target shielded' IN d)=0 THEN
  IF position('ELSIF p_action=''applyAttack'' THEN' IN d)=0 THEN RAISE EXCEPTION 'attack branch not found'; END IF;
  d:=replace(d,'ELSIF p_action=''applyAttack'' THEN','ELSIF p_action=''applyAttack'' THEN IF coalesce((t->>''shieldUntil'')::numeric,0)>ts THEN RAISE EXCEPTION ''Target shielded''; END IF;');
  EXECUTE d;
 END IF;
END $$;