CREATE OR REPLACE FUNCTION public.atomic_attack_history() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'attacker',left(coalesce(att.display_name,'اللاعب'),40),'defender',left(coalesce(def.display_name,'اللاعب'),40),'weaponKey','bomb_atomic','at',floor(extract(epoch FROM a.created_at)*1000)) ORDER BY a.created_at DESC,a.id DESC),'[]'::jsonb)
 FROM (SELECT id,actor_id,player_id,created_at FROM public.game_audit WHERE action='applyAttack' AND details->>'weaponKey'='bomb_atomic' AND details->>'targetUid'=player_id::text ORDER BY created_at DESC,id DESC LIMIT 10) a
 LEFT JOIN public.profiles att ON att.id=a.actor_id LEFT JOIN public.profiles def ON def.id=a.player_id;
$$;
REVOKE ALL ON FUNCTION public.atomic_attack_history() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.atomic_attack_history() TO service_role;