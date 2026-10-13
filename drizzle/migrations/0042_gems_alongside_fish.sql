DO $mig$
DECLARE src text; a text; z text; i int; j int;
BEGIN
src := pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure);
a := $q$ -- Royal ships: a completed trip has a 30% server-decided chance to bring gems instead of fish; keyed per trip so it cannot be rerolled.$q$;
z := $q$ ELSE
 caught:=floor(least(1,elapsed/(b->>'_tripDurationMs')::numeric)*(b->>'_tripEffectiveCap')::integer);$q$;
i := position(a in src); j := position(z in src);
IF i=0 OR j=0 OR j<i THEN RAISE EXCEPTION 'gem block not found'; END IF;
src := substr(src,1,i-1) || $q$ -- Royal ships: full trip has a 30% keyed per-trip gem chance, credited once per trip and always in addition to fish.
 bucket:=CASE b->>'type' WHEN 'fireship' THEN 'topaz' WHEN 'hurricane' THEN 'emerald' WHEN 'lightning' THEN 'ruby' END;
 ban:=false; qty:=0;
 IF bucket IS NOT NULL AND elapsed>=(b->>'_tripDurationMs')::numeric AND coalesce(b->>'_gemTrip','')<>(b->>'tripStartedAt') THEN
  day:=('x'||substr(md5(p_player::text||':'||(b->>'id')||':'||(b->>'tripStartedAt')||':hamour-gem-v1'),1,7))::bit(28)::integer;
  ban:=mod(day,100)<30;
  b:=b||jsonb_build_object('_gemTrip',b->>'tripStartedAt');
 END IF;
 IF ban THEN
  qty:=CASE WHEN bucket='ruby' THEN 2*least(greatest(coalesce((b->>'upgradeLevel')::integer,1),1),6) ELSE 14+mod(day/100,9) END;
  inv:=coalesce(s->'gems','{}'); inv:=inv||jsonb_build_object(bucket,coalesce((inv->>bucket)::integer,0)+qty);
  s:=s||jsonb_build_object('gems',inv);
 END IF;
 IF p_action='finishTribeShipTrip' THEN
  r:=CASE WHEN ban THEN jsonb_build_object('gotGems',true,'gemKey',bucket,'amount',qty,'newGemAmount',inv->bucket) ELSE jsonb_build_object('gotGems',false) END;
 ELSE
 caught:=floor(least(1,elapsed/(b->>'_tripDurationMs')::numeric)*(b->>'_tripEffectiveCap')::integer);$q$ || substr(src, j+length(z));
-- attach gem info to the fish result when gems were credited during finishTrip itself
src := replace(src, $q$r:=jsonb_build_object('caught',qty,'baseCaught',caught,'luckyApplied',qty>caught,'fishType',key,'newQty',available,'freshness',100);$q$,
 $q$r:=jsonb_build_object('caught',qty,'baseCaught',caught,'luckyApplied',qty>caught,'fishType',key,'newQty',available,'freshness',100);
 IF ban THEN r:=r||jsonb_build_object('gotGems',true,'gemKey',bucket,'amount',2*least(greatest(coalesce((b->>'upgradeLevel')::integer,1),1),6)*(CASE WHEN bucket='ruby' THEN 1 ELSE 0 END)+(CASE WHEN bucket='ruby' THEN 0 ELSE 14+mod(day/100,9) END),'newGemAmount',s->'gems'->bucket); END IF;$q$);
EXECUTE src;
END $mig$;