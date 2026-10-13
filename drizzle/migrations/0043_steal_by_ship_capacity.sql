DO $mig$
DECLARE d text;
BEGIN
  SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO d;
  d := replace(d, ',caught,500)', ',caught)');
  d := replace(d, ',0),500)::integer', ',0))::integer');
  IF position(',500)' in d) > 0 THEN RAISE EXCEPTION 'steal cap not fully removed'; END IF;
  EXECUTE d;
END
$mig$;