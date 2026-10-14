DO $mig$
DECLARE src text;
BEGIN
SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO src;
src:=replace(src,$a$key NOT IN ('sailor','murshid','lucky','police','thief','fishTrader')$a$,$a$key NOT IN ('sailor','murshid','lucky','police','thief','fishTrader','robber','spy')$a$);
src:=replace(src,$a$WHEN key IN ('police','thief','fishTrader') THEN 72000000$a$,$a$WHEN key IN ('police','thief','fishTrader','robber') THEN 72000000$a$);
src:=replace(src,$a$b:=b||jsonb_build_object('_steal',jsonb_build_object('targetUid',target,'targetBoatId',p_payload->>'targetBoatId','startedTs',ts,'max',cap,'fishType',key));$a$,
$a$until_ms:=CASE WHEN coalesce((b->>'hasRobber')::boolean,false) AND coalesce((b->>'robberUntil')::numeric,0)>ts THEN 144000 ELSE 240000 END;
b:=b||jsonb_build_object('_steal',jsonb_build_object('targetUid',target,'targetBoatId',p_payload->>'targetBoatId','startedTs',ts,'max',cap,'fishType',key,'gateMs',until_ms));$a$);
src:=replace(src,$a$r:=jsonb_build_object('maxStealable',cap,'fishType',key,'serverNow',ts);$a$,$a$r:=jsonb_build_object('maxStealable',cap,'fishType',key,'serverNow',ts,'gateMs',until_ms);$a$);
src:=replace(src,$a$IF ts-(steal->>'startedTs')::numeric<240000 THEN$a$,$a$IF ts-(steal->>'startedTs')::numeric<least(240000,greatest(144000,coalesce((steal->>'gateMs')::numeric,240000))) THEN$a$);
IF position('gateMs' IN src)=0 OR position($a$'robber','spy'$a$ IN src)=0 OR position('144000' IN src)=0 THEN RAISE EXCEPTION 'patch failed'; END IF;
EXECUTE src;
END $mig$;