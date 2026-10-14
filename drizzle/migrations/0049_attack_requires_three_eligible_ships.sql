DO $mig$
DECLARE src text; old text := $o$IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats')) OR EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats') a WHERE NOT coalesce((a->>'fishing')::boolean,false)) THEN RAISE EXCEPTION 'Ships must be fishing'; END IF;$o$;
BEGIN
  src := pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure);
  IF position('Need three eligible fishing ships' IN src) > 0 THEN RETURN; END IF;
  IF position(old IN src) = 0 THEN RAISE EXCEPTION 'attack rule anchor not found'; END IF;
  src := replace(src, old, old || E'\n' || $n$IF (SELECT count(*) FROM jsonb_array_elements(s->'boats') a WHERE coalesce((a->>'fishing')::boolean,false) AND (a->>'type' IN ('lightning','fireship','hurricane') OR coalesce((a->>'upgradeLevel')::integer,1)>=6))<3 THEN RAISE EXCEPTION 'Need three eligible fishing ships'; END IF;$n$);
  EXECUTE src;
END $mig$;