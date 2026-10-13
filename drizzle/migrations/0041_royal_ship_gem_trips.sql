DO $mig$
DECLARE src text; old1 text; old2 text; old3 text;
BEGIN
src := pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure);
old1 := $q$ELSIF p_action IN ('startTrip','finishTrip','sellBoat'$q$;
old2 := $q$ELSIF p_action='finishTrip' THEN
 IF NOT coalesce((b->>'fishing')::boolean,false) THEN RAISE EXCEPTION 'No active trip'; END IF;
 elapsed:=greatest(0,extract(epoch FROM now())*1000-(b->>'tripStartedAt')::numeric);$q$;
old3 := $q$r:=jsonb_build_object('caught',qty,'baseCaught',caught,'luckyApplied',qty>caught,'fishType',key,'newQty',available,'freshness',100);$q$;
IF position(old1 in src)=0 OR position(old2 in src)=0 OR position(old3 in src)=0 THEN RAISE EXCEPTION 'game_transaction_core changed; gem patch not applied'; END IF;
src := replace(src, old1, $q$ELSIF p_action IN ('startTrip','finishTrip','finishTribeShipTrip','sellBoat'$q$);
src := replace(src, old2, $q$ELSIF p_action IN ('finishTrip','finishTribeShipTrip') THEN
 IF NOT coalesce((b->>'fishing')::boolean,false) THEN RAISE EXCEPTION 'No active trip'; END IF;
 elapsed:=greatest(0,extract(epoch FROM now())*1000-(b->>'tripStartedAt')::numeric);
 -- Royal ships: a completed trip has a 30% server-decided chance to bring gems instead of fish; keyed per trip so it cannot be rerolled.
 bucket:=CASE b->>'type' WHEN 'hurricane' THEN 'topaz' WHEN 'fireship' THEN 'emerald' WHEN 'lightning' THEN 'ruby' END;
 ban:=false;
 IF bucket IS NOT NULL AND elapsed>=(b->>'_tripDurationMs')::numeric THEN
  day:=('x'||substr(md5(p_player::text||':'||(b->>'id')||':'||(b->>'tripStartedAt')||':hamour-gem-v1'),1,7))::bit(28)::integer;
  ban:=mod(day,100)<30;
 END IF;
 IF ban THEN
  qty:=14+mod(day/100,9); inv:=coalesce(s->'gems','{}'); inv:=inv||jsonb_build_object(bucket,coalesce((inv->>bucket)::integer,0)+qty);
  s:=s||jsonb_build_object('gems',inv); b:=b||jsonb_build_object('fishing',false,'fishCount',0,'tripStartedAt',null);
  r:=jsonb_build_object('gotGems',true,'gemKey',bucket,'amount',qty,'newGemAmount',inv->bucket,'caught',0,'baseCaught',0,'luckyApplied',false,'fishType',b->>'_tripFishType','freshness',100);
 ELSIF p_action='finishTribeShipTrip' THEN
  r:=jsonb_build_object('gotGems',false);
 ELSE$q$);
src := replace(src, old3, old3 || E'\n END IF;');
EXECUTE src;
END $mig$;