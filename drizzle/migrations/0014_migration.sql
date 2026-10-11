UPDATE public.game_catalog SET data = jsonb_set(jsonb_set(jsonb_set(data,'{boats,fireship,max}','3'),'{boats,hurricane,max}','3'),'{boats,lightning,max}','3') WHERE id='original';

ALTER FUNCTION public.game_transaction(uuid,uuid,text,jsonb,uuid) RENAME TO game_transaction_inner;
REVOKE ALL ON FUNCTION public.game_transaction_inner(uuid,uuid,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.game_transaction(p_actor uuid, p_player uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r jsonb; n_burst int; n_min int; last_repair timestamptz;
BEGIN
  IF auth.role()<>'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
  IF FOUND THEN RETURN r; END IF;
  IF p_actor=p_player AND p_action<>'getTribeMonster' THEN
    SELECT count(*) FILTER (WHERE created_at>now()-interval '2 seconds'), count(*)
      INTO n_burst, n_min FROM public.game_audit
      WHERE actor_id=p_actor AND created_at>now()-interval '1 minute' AND action NOT LIKE 'admin:%' AND action NOT LIKE 'panel:%';
    IF n_burst>=8 OR n_min>=120 THEN RAISE EXCEPTION 'Too many requests'; END IF;
    IF p_action IN ('applyAttack','triggerAttackSign') THEN
      SELECT max(created_at) INTO last_repair FROM public.game_audit
        WHERE actor_id=p_actor AND action IN ('repairBoat','repairFriendBoat') AND created_at>now()-interval '8 seconds';
      IF last_repair IS NOT NULL THEN RAISE EXCEPTION 'Repair cooldown'; END IF;
    END IF;
  END IF;
  RETURN public.game_transaction_inner(p_actor,p_player,p_action,p_payload,p_request);
END $$;
REVOKE ALL ON FUNCTION public.game_transaction(uuid,uuid,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.game_transaction(uuid,uuid,text,jsonb,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.game_transaction_inner(uuid,uuid,text,jsonb,uuid) TO service_role;