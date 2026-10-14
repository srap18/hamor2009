ALTER TABLE public.game_tribe_members ADD COLUMN role text NOT NULL DEFAULT 'member';
UPDATE public.game_tribe_members m SET role = 'leader' FROM public.game_tribes t WHERE t.id = m.tribe_id AND t.leader_id = m.player_id;
ALTER TABLE public.game_tribe_members ADD CONSTRAINT game_tribe_members_role_check CHECK (role IN ('member','moderator','leader'));

CREATE OR REPLACE FUNCTION public.tribe_transaction(p_actor uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_tribe public.game_tribes%ROWTYPE;
  v_member_tribe uuid;
  v_name text;
  v_logo text;
  v_coins numeric;
  v_cost numeric := 1000000;
  v_count integer;
BEGIN
  IF p_actor IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;

  SELECT tribe_id INTO v_member_tribe FROM public.game_tribe_members WHERE player_id = p_actor;

  IF p_action = 'createTribe' THEN
    v_name := btrim(COALESCE(p_payload->>'name', ''));
    v_logo := left(COALESCE(p_payload->>'logo', 'anchor'), 50);
    IF char_length(v_name) < 1 OR char_length(v_name) > 20 OR v_name ~ '[<>]' THEN
      RAISE EXCEPTION 'Invalid tribe name';
    END IF;
    IF v_member_tribe IS NOT NULL THEN RAISE EXCEPTION 'Already in tribe'; END IF;
    IF EXISTS (SELECT 1 FROM public.game_audit WHERE request_id = p_request AND actor_id = p_actor AND action = 'createTribe') THEN
      RAISE EXCEPTION 'Duplicate request';
    END IF;
    PERFORM 1 FROM public.player_games WHERE user_id = p_actor FOR UPDATE;
    SELECT COALESCE((state->>'coins')::numeric, 0) INTO v_coins FROM public.player_games WHERE user_id = p_actor;
    IF v_coins IS NULL OR v_coins < v_cost THEN RAISE EXCEPTION 'Insufficient'; END IF;
    UPDATE public.player_games
      SET state = jsonb_set(state, '{coins}', to_jsonb(v_coins - v_cost)), updated_at = now()
      WHERE user_id = p_actor;
    INSERT INTO public.game_tribes (name, logo, leader_id) VALUES (v_name, v_logo, p_actor) RETURNING * INTO v_tribe;
    INSERT INTO public.game_tribe_members (tribe_id, player_id, role) VALUES (v_tribe.id, p_actor, 'leader');
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details, result)
      VALUES (p_actor, p_actor, 'createTribe', p_request, jsonb_build_object('name', v_name), jsonb_build_object('tribeId', v_tribe.id));
    RETURN jsonb_build_object('tribeId', v_tribe.id, 'newBalance', v_coins - v_cost);

  ELSIF p_action = 'getTribe' THEN
    IF v_member_tribe IS NULL THEN RETURN NULL; END IF;
    SELECT * INTO v_tribe FROM public.game_tribes WHERE id = v_member_tribe;
    IF NOT FOUND THEN RETURN NULL; END IF;
    RETURN jsonb_build_object(
      'id', v_tribe.id, 'name', v_tribe.name, 'logo', v_tribe.logo,
      'statement', v_tribe.statement, 'level', v_tribe.level, 'donation', v_tribe.donation,
      'leaderId', v_tribe.leader_id, 'isLeader', v_tribe.leader_id = p_actor,
      'isModerator', EXISTS (SELECT 1 FROM public.game_tribe_members m WHERE m.tribe_id = v_tribe.id AND m.player_id = p_actor AND m.role IN ('leader','moderator')),
      'members', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'uid', m.player_id, 'name', p.display_name, 'donations', m.donations,
          'role', m.role,
          'isSheikh', m.player_id = v_tribe.leader_id, 'isMe', m.player_id = p_actor
        ) ORDER BY m.donations DESC)
        FROM public.game_tribe_members m JOIN public.profiles p ON p.id = m.player_id
        WHERE m.tribe_id = v_tribe.id
      ), '[]'::jsonb)
    );

  ELSIF p_action = 'leaveTribe' THEN
    IF v_member_tribe IS NULL THEN RAISE EXCEPTION 'Not in a tribe'; END IF;
    SELECT * INTO v_tribe FROM public.game_tribes WHERE id = v_member_tribe;
    IF v_tribe.leader_id = p_actor THEN
      SELECT count(*) INTO v_count FROM public.game_tribe_members WHERE tribe_id = v_tribe.id;
      IF v_count > 1 THEN
        UPDATE public.game_tribes SET leader_id = (
          SELECT player_id FROM public.game_tribe_members
          WHERE tribe_id = v_tribe.id AND player_id <> p_actor
          ORDER BY joined_at ASC LIMIT 1
        ) WHERE id = v_tribe.id;
        UPDATE public.game_tribe_members SET role = 'leader'
          WHERE tribe_id = v_tribe.id AND player_id = (SELECT leader_id FROM public.game_tribes WHERE id = v_tribe.id);
      ELSE
        DELETE FROM public.game_tribes WHERE id = v_tribe.id;
      END IF;
    END IF;
    DELETE FROM public.game_tribe_members WHERE tribe_id = v_member_tribe AND player_id = p_actor;
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details)
      VALUES (p_actor, p_actor, 'leaveTribe', p_request, jsonb_build_object('tribeId', v_member_tribe));
    RETURN jsonb_build_object('ok', true);
  END IF;

  RAISE EXCEPTION 'Unknown tribe action';
END;
$$;
REVOKE ALL ON FUNCTION public.tribe_transaction(uuid, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tribe_transaction(uuid, text, jsonb, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.tribe_join_transaction(p_actor uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_tribe public.game_tribes%ROWTYPE;
  v_target uuid;
  v_count integer;
  v_lead_tribe uuid;
  v_my_role text;
  v_target_role text;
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

  SELECT m.tribe_id, m.role INTO v_lead_tribe, v_my_role FROM public.game_tribe_members m
    WHERE m.player_id = p_actor AND m.role IN ('leader','moderator');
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
  ELSIF p_action = 'promoteModerator' THEN
    IF v_my_role <> 'leader' THEN RAISE EXCEPTION 'Leader only'; END IF;
    UPDATE public.game_tribe_members SET role = 'moderator'
      WHERE tribe_id = v_lead_tribe AND player_id = v_target AND role = 'member';
    IF NOT FOUND THEN RAISE EXCEPTION 'Member not found'; END IF;
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details)
      VALUES (p_actor, v_target, 'promoteModerator', p_request, jsonb_build_object('tribeId', v_lead_tribe));
    RETURN jsonb_build_object('ok', true);
  ELSIF p_action = 'demoteModerator' THEN
    IF v_my_role <> 'leader' THEN RAISE EXCEPTION 'Leader only'; END IF;
    UPDATE public.game_tribe_members SET role = 'member'
      WHERE tribe_id = v_lead_tribe AND player_id = v_target AND role = 'moderator';
    IF NOT FOUND THEN RAISE EXCEPTION 'Member not found'; END IF;
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details)
      VALUES (p_actor, v_target, 'demoteModerator', p_request, jsonb_build_object('tribeId', v_lead_tribe));
    RETURN jsonb_build_object('ok', true);
  ELSIF p_action = 'kickMember' THEN
    SELECT role INTO v_target_role FROM public.game_tribe_members WHERE tribe_id = v_lead_tribe AND player_id = v_target;
    IF v_target_role IS NULL THEN RAISE EXCEPTION 'Member not found'; END IF;
    IF v_target_role = 'leader' THEN RAISE EXCEPTION 'Cannot kick leader'; END IF;
    IF v_my_role <> 'leader' AND v_target_role <> 'member' THEN RAISE EXCEPTION 'Leader only'; END IF;
    DELETE FROM public.game_tribe_members WHERE tribe_id = v_lead_tribe AND player_id = v_target;
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details)
      VALUES (p_actor, v_target, 'kickMember', p_request, jsonb_build_object('tribeId', v_lead_tribe));
    RETURN jsonb_build_object('ok', true);
  ELSIF p_action = 'promoteToLeader' THEN
    IF v_my_role <> 'leader' THEN RAISE EXCEPTION 'Leader only'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.game_tribe_members WHERE tribe_id = v_lead_tribe AND player_id = v_target) THEN RAISE EXCEPTION 'Member not found'; END IF;
    UPDATE public.game_tribes SET leader_id = v_target WHERE id = v_lead_tribe;
    UPDATE public.game_tribe_members SET role = 'leader' WHERE tribe_id = v_lead_tribe AND player_id = v_target;
    UPDATE public.game_tribe_members SET role = 'moderator' WHERE tribe_id = v_lead_tribe AND player_id = p_actor;
    INSERT INTO public.game_audit (actor_id, player_id, action, request_id, details)
      VALUES (p_actor, v_target, 'promoteToLeader', p_request, jsonb_build_object('tribeId', v_lead_tribe));
    RETURN jsonb_build_object('ok', true);
  END IF;
  RAISE EXCEPTION 'Unknown tribe action';
END;
$$;
REVOKE ALL ON FUNCTION public.tribe_join_transaction(uuid, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tribe_join_transaction(uuid, text, jsonb, uuid) TO service_role;