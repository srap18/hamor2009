CREATE OR REPLACE FUNCTION public.competition_scores(p_comp uuid)
 RETURNS TABLE(player_id uuid, display_name text, score numeric)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 WITH c AS (SELECT * FROM public.game_competitions WHERE id=p_comp AND (active OR public.admin_allowed(auth.uid(),'events') OR auth.role()='service_role'))
 SELECT a.actor_id, max(p.display_name), sum(CASE c.metric
   WHEN 'fishSold' THEN coalesce((a.result->>'totalEarned')::numeric,0)
   WHEN 'fishCaught' THEN coalesce((a.result->>'caught')::numeric,0)
   WHEN 'fishType' THEN CASE WHEN a.result->>'fishType'=c.fish_key THEN coalesce((a.result->>'caught')::numeric,0) ELSE 0 END
   WHEN 'attackDamage' THEN coalesce((a.result->>'totalDamage')::numeric,0)
   WHEN 'attackCount' THEN 1
   ELSE CASE WHEN a.details->>'weaponKey' IN ('bomb_atomic','missile_explosion') THEN 210000 ELSE coalesce((public.game_weapon_definition(a.details->>'weaponKey','{}'::jsonb)->>'damage')::numeric,0) END END) AS score
 FROM c JOIN public.game_audit a ON a.actor_id=a.player_id AND a.created_at>=c.starts_at AND a.created_at<c.ends_at
  AND a.action=CASE c.metric WHEN 'fishSold' THEN 'sellFish' WHEN 'fishCaught' THEN 'finishTrip' WHEN 'fishType' THEN 'finishTrip' WHEN 'monsterDamage' THEN 'attackMonster' ELSE 'applyAttack' END
 JOIN public.profiles p ON p.id=a.actor_id
 LEFT JOIN public.player_games g ON g.user_id=a.actor_id
 WHERE NOT coalesce(g.banned,false)
  AND NOT EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=a.actor_id AND ur.role<>'user')
  AND NOT EXISTS (SELECT 1 FROM public.admin_staff s WHERE s.user_id=a.actor_id)
 GROUP BY a.actor_id HAVING sum(1)>0
 ORDER BY score DESC, a.actor_id LIMIT 100
$function$;