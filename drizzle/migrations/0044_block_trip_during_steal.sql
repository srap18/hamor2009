DO $mig$
DECLARE d text; anchor text := 'IF p_action NOT IN (''useCrew''';
BEGIN
  SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO d;
  IF position(anchor in d) = 0 THEN RAISE EXCEPTION 'anchor missing'; END IF;
  d := replace(d, anchor, 'IF p_action=''startTrip'' AND EXISTS(SELECT 1 FROM public.player_games pg, jsonb_array_elements(pg.state->''boats'') v WHERE pg.user_id=p_player AND v.value->>''id''=p_payload->>''boatId'' AND v.value->''_steal'' IS NOT NULL) THEN RAISE EXCEPTION ''Ship busy''; END IF;
' || anchor);
  EXECUTE d;
END
$mig$;