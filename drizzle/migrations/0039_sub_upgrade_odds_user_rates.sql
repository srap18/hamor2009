DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure);
  IF position('WHEN 1 THEN 0.7 WHEN 2 THEN 0.55 WHEN 3 THEN 0.4 WHEN 4 THEN 0.25 ELSE 0.15' in d)=0 THEN RAISE EXCEPTION 'upgrade odds not found'; END IF;
  d := replace(d, 'WHEN 1 THEN 0.7 WHEN 2 THEN 0.55 WHEN 3 THEN 0.4 WHEN 4 THEN 0.25 ELSE 0.15', 'WHEN 1 THEN 0.8 WHEN 2 THEN 0.65 WHEN 3 THEN 0.5 WHEN 4 THEN 0.35 ELSE 0.25');
  EXECUTE d;
END $$;