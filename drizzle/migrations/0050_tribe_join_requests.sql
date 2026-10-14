CREATE TABLE public.game_tribe_join_requests (
  tribe_id uuid NOT NULL REFERENCES public.game_tribes(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tribe_id, player_id)
);
GRANT ALL ON public.game_tribe_join_requests TO service_role;
ALTER TABLE public.game_tribe_join_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX game_tribe_join_requests_player_idx ON public.game_tribe_join_requests(player_id);

CREATE OR REPLACE FUNCTION public.tribe_join_transaction(p_actor uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_tribe public.game_tribes%ROWTYPE;
  v_target uuid;
  v_count integer;
  v_lead_tribe uuid;
BEGIN
  IF p_actor IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
  IF p_action = 'sendJoinRequest' THEN
    SELECT * INTO v_tribe FROM public.game_tribes WHERE id = (p_payload->>'tribeId')::uuid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Tribe not found'; END IF;
    PERFORM 1 FROM public.player_games WHERE user_id = p_actor FOR UPDATE;
    IF EXISTS (SELECT 1 FROM public.player_games WHERE user_id = p_actor AND banned) THEN RAISE EXCEPTION 'Account suspended'; END IF;
    IF EXISTS (SELECT 1 FROM public.game_tribe_members WHERE player_id = p_actor) THEN RAISE EXCEPTION 'Already in tribe'; END IF;
    IF EXISTS (SELECT 1 FROM public.game_tribe_join_requests WHERE tribe_id = v_tribe.id AND player_id = p_actor) THEN RAISE EXCEPTION 'Request already sent'; END IF;
    SELECT count(*) INTO v_count FROM public.game_tribe_join_requests WHERE player_id = p_actor;
    IF v_count >= 10 THEN RAISE EXCEPTION 'Too many pending'; END IF;
    SELECT count(*) INTO v_count FROM public.game_tribe_members WHERE tribe_id = v_tribe.id;
    IF v_count >= 5 + v_tribe.level THEN RAISE EXCEPTION 'Tribe full'; END IF;
    INSERT INTO public.game_tribe_join_requests (tribe_id, player_id) VALUES (v_tribe.id, p_actor);
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details)
      VALUES (p_actor, p_actor, 'sendJoinRequest', p_request, jsonb_build_object('tribeId', v_tribe.id));
    RETURN jsonb_build_object('ok', true);
  END IF;

  SELECT t.id INTO v_lead_tribe FROM public.game_tribes t WHERE t.leader_id = p_actor
    AND EXISTS (SELECT 1 FROM public.game_tribe_members m WHERE m.tribe_id = t.id AND m.player_id = p_actor);
  IF v_lead_tribe IS NULL THEN RAISE EXCEPTION 'Leader only'; END IF;

  IF p_action = 'getJoinRequests' THEN
    RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('uid', r.player_id, 'name', p.display_name,
        'coins', COALESCE((g.state->>'totalEarned')::numeric, 0)) ORDER BY r.created_at)
      FROM public.game_tribe_join_requests r JOIN public.profiles p ON p.id = r.player_id
      LEFT JOIN public.player_games g ON g.user_id = r.player_id
      WHERE r.tribe_id = v_lead_tribe), '[]'::jsonb);
  END IF;

  v_target := (p_payload->>'uid')::uuid;
  IF p_action = 'declineJoinRequest' THEN
    DELETE FROM public.game_tribe_join_requests WHERE tribe_id = v_lead_tribe AND player_id = v_target;
    IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details)
      VALUES (p_actor, v_target, 'declineJoinRequest', p_request, jsonb_build_object('tribeId', v_lead_tribe));
    RETURN jsonb_build_object('ok', true);
  ELSIF p_action = 'acceptJoinRequest' THEN
    SELECT * INTO v_tribe FROM public.game_tribes WHERE id = v_lead_tribe FOR UPDATE;
    PERFORM 1 FROM public.player_games WHERE user_id = v_target FOR UPDATE;
    IF NOT EXISTS (SELECT 1 FROM public.game_tribe_join_requests WHERE tribe_id = v_lead_tribe AND player_id = v_target) THEN RAISE EXCEPTION 'Request not found'; END IF;
    IF EXISTS (SELECT 1 FROM public.game_tribe_members WHERE player_id = v_target) THEN
      DELETE FROM public.game_tribe_join_requests WHERE player_id = v_target;
      RAISE EXCEPTION 'Player already in tribe';
    END IF;
    SELECT count(*) INTO v_count FROM public.game_tribe_members WHERE tribe_id = v_lead_tribe;
    IF v_count >= 5 + v_tribe.level THEN RAISE EXCEPTION 'Tribe full'; END IF;
    INSERT INTO public.game_tribe_members (tribe_id, player_id) VALUES (v_lead_tribe, v_target);
    DELETE FROM public.game_tribe_join_requests WHERE player_id = v_target;
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details)
      VALUES (p_actor, v_target, 'acceptJoinRequest', p_request, jsonb_build_object('tribeId', v_lead_tribe));
    RETURN jsonb_build_object('ok', true);
  END IF;
  RAISE EXCEPTION 'Unknown tribe action';
END;
$$;
REVOKE ALL ON FUNCTION public.tribe_join_transaction(uuid, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tribe_join_transaction(uuid, text, jsonb, uuid) TO service_role;