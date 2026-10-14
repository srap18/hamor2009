DO $mig$
DECLARE src text;
BEGIN
SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO src;
src:=replace(src,$a$cap:=least(public.game_ship_capacity(b,c),caught);
IF cap<1 THEN RAISE EXCEPTION 'Nothing to steal';END IF;$a$,
$a$hp:=coalesce((m->>'_tripEffectiveCap')::numeric,public.game_ship_capacity(m,c));
cap:=least(public.game_ship_capacity(b,c),hp);
IF caught<1 OR cap<1 THEN RAISE EXCEPTION 'Nothing to steal';END IF;
dmg:=hp/greatest(1,(m->>'_tripDurationMs')::numeric)*1.4*CASE WHEN coalesce((b->>'hasRobber')::boolean,false) AND coalesce((b->>'robberUntil')::numeric,0)>ts THEN 1.4 ELSE 1 END;
total:=least(cap,ceil(hp*0.3));$a$);
src:=replace(src,$a$until_ms:=CASE WHEN coalesce((b->>'hasRobber')::boolean,false) AND coalesce((b->>'robberUntil')::numeric,0)>ts THEN 144000 ELSE 240000 END;
b:=b||jsonb_build_object('_steal',jsonb_build_object('targetUid',target,'targetBoatId',p_payload->>'targetBoatId','startedTs',ts,'max',cap,'fishType',key,'gateMs',until_ms));$a$,
$a$until_ms:=ceil(total/dmg);
b:=b||jsonb_build_object('_steal',jsonb_build_object('targetUid',target,'targetBoatId',p_payload->>'targetBoatId','startedTs',ts,'max',cap,'fishType',key,'gateMs',until_ms,'rate',dmg,'threshold',total,'targetCap',hp));$a$);
src:=replace(src,$a$r:=jsonb_build_object('maxStealable',cap,'fishType',key,'serverNow',ts,'gateMs',until_ms);$a$,
$a$r:=jsonb_build_object('maxStealable',cap,'fishType',key,'serverNow',ts,'gateMs',until_ms,'rate',dmg,'threshold',total);$a$);
src:=replace(src,$a$IF ts-(steal->>'startedTs')::numeric<least(240000,greatest(144000,coalesce((steal->>'gateMs')::numeric,240000))) THEN RAISE EXCEPTION 'Too early';END IF;$a$,
$a$IF steal ? 'rate' THEN
total:=least((steal->>'max')::numeric,floor(greatest(0,ts-(steal->>'startedTs')::numeric)*(steal->>'rate')::numeric));
IF total<(steal->>'threshold')::numeric AND EXISTS(SELECT 1 FROM jsonb_array_elements(t->'boats') v WHERE v->>'id'=steal->>'targetBoatId' AND coalesce((v->>'fishing')::boolean,false)) THEN RAISE EXCEPTION 'Too early';END IF;
ELSE
IF ts-(steal->>'startedTs')::numeric<least(240000,greatest(144000,coalesce((steal->>'gateMs')::numeric,240000))) THEN RAISE EXCEPTION 'Too early';END IF;
total:=(steal->>'max')::numeric;
END IF;$a$);
src:=replace(src,$a$qty:=least((steal->>'max')::numeric,$a$,$a$qty:=least(total,$a$);
IF position($a$'threshold',total$a$ IN src)=0 OR position($a$steal ? 'rate'$a$ IN src)=0 OR position($a$qty:=least(total,caught)$a$ IN src)=0 OR position('hp*0.3' IN src)=0 THEN RAISE EXCEPTION 'patch failed'; END IF;
EXECUTE src;
END $mig$;