CREATE OR REPLACE FUNCTION public.guard_game_chat()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM 1 FROM public.player_games WHERE user_id=NEW.sender_id AND NOT banned FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'الحساب موقوف أو غير موجود'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_chat_mutes WHERE player_id=NEW.sender_id AND muted_until>now()) THEN RAISE EXCEPTION 'أنت مكتوم في الشات حتى انتهاء مدة الكتم'; END IF;
 NEW.body:=regexp_replace(trim(regexp_replace(NEW.body,'[<>]','','g')),'[ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz]','*','g');
 IF length(NEW.body)<1 OR length(NEW.body)>300 THEN RAISE EXCEPTION 'الرسالة فارغة أو طويلة جدًا'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_chat_messages WHERE sender_id=NEW.sender_id AND created_at>now()-interval '2 seconds') THEN RAISE EXCEPTION 'انتظر ثانيتين قبل إرسال رسالة أخرى'; END IF;
 IF (SELECT count(*) FROM public.game_chat_messages WHERE sender_id=NEW.sender_id AND created_at>now()-interval '1 minute')>=20 THEN RAISE EXCEPTION 'وصلت حد الرسائل؛ انتظر دقيقة'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_chat_messages WHERE sender_id=NEW.sender_id AND created_at>now()-interval '1 minute' AND public.normalize_game_chat(body)=public.normalize_game_chat(NEW.body)) THEN RAISE EXCEPTION 'لا تكرر نفس الرسالة خلال دقيقة'; END IF;
 RETURN NEW;
END $function$;