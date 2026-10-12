CREATE TABLE public.game_steal_penalties (
  player_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  boat_id text NOT NULL,
  penalty_until timestamptz NOT NULL,
  stopped_by uuid NOT NULL REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.game_steal_penalties TO service_role;
ALTER TABLE public.game_steal_penalties ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.stop_game_steal(p_actor uuid, p_thief uuid, p_request uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  victim_state jsonb;
  thief_state jsonb;
  thief_boat jsonb;
  thief_boat_id text;
  penalty_end timestamptz := now() + interval '1 hour';
  result jsonb;
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF p_actor = p_thief THEN RAISE EXCEPTION 'Invalid target'; END IF;

  PERFORM user_id FROM public.player_games
  WHERE user_id IN (p_actor, p_thief)
  ORDER BY user_id
  FOR UPDATE;

  SELECT state INTO victim_state FROM public.player_games WHERE user_id = p_actor AND NOT banned;
  SELECT state INTO thief_state FROM public.player_games WHERE user_id = p_thief AND NOT banned;
  IF victim_state IS NULL OR thief_state IS NULL THEN RAISE EXCEPTION 'Player unavailable'; END IF;

  SELECT value, value->>'id'
  INTO thief_boat, thief_boat_id
  FROM jsonb_array_elements(thief_state->'boats') value
  WHERE value->'_steal'->>'targetUid' = p_actor::text
  LIMIT 1;
  IF thief_boat IS NULL THEN RAISE EXCEPTION 'No active steal'; END IF;

  thief_state := jsonb_set(
    thief_state,
    '{boats}',
    (SELECT coalesce(jsonb_agg(CASE
      WHEN v->'_steal'->>'targetUid' = p_actor::text THEN v-'_steal'
      ELSE v
    END ORDER BY o), '[]'::jsonb)
    FROM jsonb_array_elements(thief_state->'boats') WITH ORDINALITY x(v,o))
  );

  INSERT INTO public.game_steal_penalties(player_id, boat_id, penalty_until, stopped_by, updated_at)
  VALUES (p_thief, thief_boat_id, penalty_end, p_actor, now())
  ON CONFLICT (player_id) DO UPDATE SET
    boat_id = EXCLUDED.boat_id,
    penalty_until = greatest(public.game_steal_penalties.penalty_until, EXCLUDED.penalty_until),
    stopped_by = EXCLUDED.stopped_by,
    updated_at = now();

  UPDATE public.player_games SET state = thief_state, updated_at = now() WHERE user_id = p_thief;

  result := jsonb_build_object(
    'ok', true,
    'penaltyUntil', floor(extract(epoch FROM penalty_end) * 1000),
    'boatId', thief_boat_id
  );
  INSERT INTO public.game_audit(actor_id, player_id, action, request_id, details, result)
  VALUES (p_actor, p_actor, 'stopSteal', p_request, jsonb_build_object('thiefUid', p_thief), result);
  INSERT INTO public.game_audit(actor_id, player_id, action, request_id, details, result)
  VALUES (p_actor, p_thief, 'stealPenalty', gen_random_uuid(), jsonb_build_object('stoppedBy', p_actor, 'boatId', thief_boat_id), result);
  RETURN result;
END
$function$;
REVOKE ALL ON FUNCTION public.stop_game_steal(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stop_game_steal(uuid, uuid, uuid) TO service_role;