DO $m$
DECLARE d text := pg_get_functiondef('public.game_transaction_core'::regproc);
BEGIN
  IF position('_noGemRental' in d)=0 THEN
    d := replace(d, $x$IF bucket IS NOT NULL AND elapsed>=(b->>'_tripDurationMs')::numeric$x$, $x$IF bucket IS NOT NULL AND nullif(b->>'rentUntil','') IS NULL /*_noGemRental*/ AND elapsed>=(b->>'_tripDurationMs')::numeric$x$);
    IF position('_noGemRental' in d)=0 THEN RAISE EXCEPTION 'gem rule not found'; END IF;
    EXECUTE d;
  END IF;
END $m$;