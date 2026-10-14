DO $mig$
DECLARE src text;
old text := $o$(a->>'type' IN ('lightning','fireship','hurricane') OR coalesce((a->>'upgradeLevel')::integer,1)>=6)$o$;
new text := $n$(a->>'type' IN ('lightning','fireship','hurricane','hurricaneMax','schooner','xship','bigFishingBoat','ambush','yacht','advancedVessel','iceBoat','dredger','navalExpo','researchCenter','submarine'))$n$;
BEGIN
  src := pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure);
  IF position(new IN src) > 0 THEN RETURN; END IF;
  IF position(old IN src) = 0 THEN RAISE EXCEPTION 'attack eligibility anchor not found'; END IF;
  src := replace(src, old, new);
  EXECUTE src;
END $mig$;