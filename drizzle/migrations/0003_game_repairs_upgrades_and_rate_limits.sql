DO $$ DECLARE definition text; BEGIN SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO definition;
definition:=replace(definition,'IF ban AND p_action', 'IF p_action<>''load'' AND (SELECT count(*) FROM public.game_audit WHERE actor_id=p_actor AND created_at>now()-interval ''1 minute'')>=60 THEN RAISE EXCEPTION ''Too many requests''; END IF; IF ban AND p_action');
definition:=replace(definition,'''sellBoat'',''useCrew'',''repairBoat''','''sellBoat'',''useCrew'',''repairBoat'',''upgradeBoat''');
definition:=replace(definition,'cost:=(d->>''fishingTimeMs'')::numeric;', 'cost:=(d->>''fishingTimeMs'')::numeric; IF b->>''type''=''submarine'' THEN d:=d||jsonb_build_object(''capacity'',CASE coalesce((b->>''upgradeLevel'')::integer,1) WHEN 2 THEN 43000 WHEN 3 THEN 48000 WHEN 4 THEN 55000 WHEN 5 THEN 60000 WHEN 6 THEN 70000 ELSE 35000 END); END IF;');
definition:=replace(definition,'ELSE RAISE EXCEPTION ''Repair unavailable''; END IF;',
'ELSIF p_action=''upgradeBoat'' THEN
 IF b->>''type''<>''submarine'' OR coalesce((b->>''upgradeLevel'')::integer,1)>=6 OR coalesce((b->>''fishing'')::boolean,false) THEN RAISE EXCEPTION ''Cannot upgrade''; END IF;
 cost:=8000000; IF (s->>''coins'')::numeric<cost THEN RAISE EXCEPTION ''Insufficient''; END IF;
 ban:=random()<0.9; qty:=greatest(1,(b->>''upgradeLevel'')::integer+CASE WHEN ban THEN 1 ELSE -1 END);
 b:=b||jsonb_build_object(''upgradeLevel'',qty);s:=s||jsonb_build_object(''coins'',(s->>''coins'')::numeric-cost);r:=jsonb_build_object(''newLevel'',qty,''upgradeSuccess'',ban,''newCoins'',s->''coins'');
 ELSE
 key:=p_payload->>''itemKey''; inv:=coalesce(s->''repairItems'',''{}'');qty:=coalesce((inv->>key)::integer,0);
 IF qty<1 OR c->''toolbox''->key IS NULL THEN RAISE EXCEPTION ''Missing toolbox''; END IF;
 available:=coalesce((b->>''_health'')::numeric,(d->>''capacity'')::numeric); IF available>=(d->>''capacity'')::numeric THEN RAISE EXCEPTION ''Ship health full''; END IF;
 cost:=CASE key WHEN ''toolbox_small'' THEN 500 WHEN ''toolbox_medium'' THEN 2000 WHEN ''toolbox_large'' THEN 10000 ELSE 70000 END;
 available:=least((d->>''capacity'')::numeric,available+cost);inv:=inv||jsonb_build_object(key,qty-1);s:=s||jsonb_build_object(''repairItems'',inv);b:=b||jsonb_build_object(''_health'',available,''_healthTs'',floor(extract(epoch FROM now())*1000));r:=jsonb_build_object(''newHealth'',available);
 END IF;');
definition:=replace(definition,'ELSIF p_action=''sellFish'' THEN',
'ELSIF p_action=''upgradeMarketLevel'' THEN
 qty:=coalesce((s->>''marketLevel'')::integer,1);cost:=CASE qty WHEN 1 THEN 10000 WHEN 2 THEN 250000 WHEN 3 THEN 2500000 WHEN 4 THEN 40000000 ELSE NULL END;
 IF cost IS NULL OR (s->>''coins'')::numeric<cost THEN RAISE EXCEPTION ''Insufficient''; END IF;
 s:=s||jsonb_build_object(''marketLevel'',qty+1,''coins'',(s->>''coins'')::numeric-cost);r:=jsonb_build_object(''newLevel'',qty+1,''newCoins'',s->''coins'');
 ELSIF p_action=''sellFish'' THEN');
EXECUTE definition; END $$;
REVOKE INSERT,UPDATE,DELETE ON public.player_games,public.game_audit,public.user_roles,public.game_catalog FROM anon,authenticated;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid,_role text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT (_user_id=auth.uid() OR auth.role()='service_role') AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;