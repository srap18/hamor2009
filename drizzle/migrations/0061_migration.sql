-- Task facts that live outside the player snapshot (completed thefts, tribe membership).
CREATE OR REPLACE FUNCTION public.game_task_facts(p_player uuid, s jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s || jsonb_build_object(
    'successfulSteals', greatest(coalesce((s->>'successfulSteals')::integer,0),
      CASE WHEN EXISTS(SELECT 1 FROM public.game_audit a WHERE a.player_id=p_player AND a.actor_id=p_player AND a.action='finishSteal' AND coalesce(a.details->>'cancel','false')<>'true' AND a.result ? 'state') THEN 1 ELSE 0 END),
    'tribeId', coalesce(nullif(s->>'tribeId',''), (SELECT m.tribe_id::text FROM public.game_tribe_members m WHERE m.player_id=p_player LIMIT 1)))
$$;
REVOKE ALL ON FUNCTION public.game_task_facts(uuid,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.game_task_facts(uuid,jsonb) TO service_role;

DO $do$
DECLARE src text;
BEGIN
  src := pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure);
  IF position('public.game_task_completed(key,s,c)' in src) = 0 THEN RAISE EXCEPTION 'task check not found'; END IF;
  src := replace(src, 'public.game_task_completed(key,s,c)', 'public.game_task_completed(key,public.game_task_facts(p_player,s),c)');
  -- Daily login follows Saudi time, matching the calendar players see.
  IF position($q$to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD')$q$ in src) = 0 THEN RAISE EXCEPTION 'daily date not found'; END IF;
  src := replace(src, $q$to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD')$q$, $q$to_char(now() AT TIME ZONE 'Asia/Riyadh','YYYY-MM-DD')$q$);
  EXECUTE src;
END $do$;