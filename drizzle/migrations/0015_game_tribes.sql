CREATE TABLE public.game_tribes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  logo text NOT NULL DEFAULT 'anchor',
  leader_id uuid NOT NULL REFERENCES public.profiles(id),
  statement text NOT NULL DEFAULT '',
  level integer NOT NULL DEFAULT 1,
  donation numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_tribes TO authenticated;
GRANT ALL ON public.game_tribes TO service_role;
ALTER TABLE public.game_tribes ENABLE ROW LEVEL SECURITY;
CREATE POLICY tribes_read ON public.game_tribes FOR SELECT TO authenticated USING (true);

CREATE TABLE public.game_tribe_members (
  tribe_id uuid NOT NULL REFERENCES public.game_tribes(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id),
  donations numeric NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tribe_id, player_id)
);
GRANT SELECT ON public.game_tribe_members TO authenticated;
GRANT ALL ON public.game_tribe_members TO service_role;
ALTER TABLE public.game_tribe_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY tribe_members_read ON public.game_tribe_members FOR SELECT TO authenticated USING (true);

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
    -- Idempotency: same request id returns the recorded result.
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
    INSERT INTO public.game_tribe_members (tribe_id, player_id) VALUES (v_tribe.id, p_actor);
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
      'members', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'uid', m.player_id, 'name', p.display_name, 'donations', m.donations,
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