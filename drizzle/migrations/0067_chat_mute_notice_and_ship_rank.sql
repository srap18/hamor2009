CREATE OR REPLACE FUNCTION public.chat_mute_message(p_player uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT CASE WHEN m.muted_until IS NULL THEN NULL ELSE
  'أنت مكتوم من الشات 🔇 باقي '||CASE WHEN m.muted_until-now() >= interval '1 hour' THEN ceil(extract(epoch from m.muted_until-now())/3600)::int||' ساعة' ELSE greatest(1,ceil(extract(epoch from m.muted_until-now())/60))::int||' دقيقة' END END
 FROM (SELECT max(muted_until) muted_until FROM public.game_chat_mutes WHERE player_id=p_player AND muted_until>now()) m $$;
REVOKE ALL ON FUNCTION public.chat_mute_message(uuid) FROM PUBLIC, anon, authenticated;

DO $do$
DECLARE src text; old text := $o$IF EXISTS(SELECT 1 FROM public.game_chat_mutes WHERE player_id=p_actor AND muted_until>now()) THEN RAISE EXCEPTION 'أنت مكتوم في الشات حتى انتهاء مدة الكتم'; END IF;$o$;
BEGIN
 SELECT pg_get_functiondef('public.send_game_chat(uuid,text,text,uuid)'::regprocedure) INTO src;
 src := replace(src, old, $n$IF public.chat_mute_message(p_actor) IS NOT NULL THEN RAISE EXCEPTION '%', public.chat_mute_message(p_actor); END IF;$n$);
 EXECUTE src;
 SELECT pg_get_functiondef('public.guard_game_chat()'::regprocedure) INTO src;
 src := replace(src, replace(old,'p_actor','NEW.sender_id'), $n$IF public.chat_mute_message(NEW.sender_id) IS NOT NULL THEN RAISE EXCEPTION '%', public.chat_mute_message(NEW.sender_id); END IF;
 IF NOT public.has_role(NEW.sender_id,'admin') AND NOT EXISTS(SELECT 1 FROM public.player_games g, jsonb_array_elements(coalesce(g.state->'boats','[]'::jsonb)) a WHERE g.user_id=NEW.sender_id AND a->>'type' IS NOT NULL AND a->>'type' NOT IN ('basic','advanced')) THEN RAISE EXCEPTION 'لا يمكنك الكتابة في الشات! يجب أن تمتلك سفينة من المستوى الثالث في السوق فما فوق (سفينة الصيد الثالثة أو أعلى، أو سفن القبيلة).'; END IF;$n$);
 EXECUTE src;
END $do$;