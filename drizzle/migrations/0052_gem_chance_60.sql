DO $mig$
DECLARE src text; old text; new text;
BEGIN
src := pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure);
old := $q$ban:=mod(day,100)<30;$q$;
new := $q$ban:=mod(day,100)<60;$q$;
IF position(old in src)=0 THEN RAISE EXCEPTION 'gem chance line not found'; END IF;
src := replace(src, old, new);
src := replace(src, 'has a 30% keyed per-trip gem chance', 'has a 60% keyed per-trip gem chance');
EXECUTE src;
END $mig$;