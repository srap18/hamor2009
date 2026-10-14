DO $mig$
DECLARE src text;
BEGIN
SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO src;
src:=replace(src,$a$*1.4*CASE WHEN coalesce((b->>'hasRobber')::boolean,false) AND coalesce((b->>'robberUntil')::numeric,0)>ts THEN 1.4 ELSE 1 END;$a$,$a$*1.4;$a$);
IF position($a$(m->>'_tripDurationMs')::numeric)*1.4;$a$ IN src)=0 THEN RAISE EXCEPTION 'patch failed'; END IF;
EXECUTE src;
END $mig$;