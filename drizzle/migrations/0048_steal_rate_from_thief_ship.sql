DO $mig$
DECLARE src text;
BEGIN
SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO src;
src:=replace(src,$a$dmg:=hp/greatest(1,(m->>'_tripDurationMs')::numeric)*1.4;$a$,
$a$dmg:=public.game_ship_capacity(b,c)/greatest(1,(c->'boats'->(b->>'type')->>'fishingTimeMs')::numeric)*1.4;$a$);
IF position($a$(c->'boats'->(b->>'type')->>'fishingTimeMs')::numeric)*1.4;$a$ IN src)=0 THEN RAISE EXCEPTION 'patch failed'; END IF;
EXECUTE src;
END $mig$;