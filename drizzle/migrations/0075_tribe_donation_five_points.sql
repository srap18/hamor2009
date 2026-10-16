DO $mig$
DECLARE src text;
BEGIN
  src := pg_get_functiondef('public.tribe_economy(uuid,text,jsonb,uuid)'::regprocedure);
  IF position('SET donation=donation+1' IN src) = 0 THEN RAISE EXCEPTION 'donation pattern missing'; END IF;
  src := replace(src, 'SET donation=donation+1', 'SET donation=donation+5');
  src := replace(src, 'SET donations=donations+1', 'SET donations=donations+5');
  EXECUTE src;
END $mig$;