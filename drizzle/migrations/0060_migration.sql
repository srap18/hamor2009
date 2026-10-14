CREATE TABLE public.player_signal_topics (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  topic text NOT NULL UNIQUE DEFAULT ('sig_' || replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-',''))
);
ALTER TABLE public.player_signal_topics ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.player_signal_topics TO service_role;
REVOKE ALL ON public.player_signal_topics FROM anon, authenticated;

-- Returns the caller's private, unguessable wake-up topic. Pings carry no game data.
CREATE OR REPLACE FUNCTION public.get_my_signal_topic() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  INSERT INTO public.player_signal_topics(user_id) VALUES (auth.uid()) ON CONFLICT (user_id) DO NOTHING;
  SELECT topic INTO t FROM public.player_signal_topics WHERE user_id = auth.uid();
  RETURN t;
END $$;
REVOKE ALL ON FUNCTION public.get_my_signal_topic() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_my_signal_topic() TO authenticated;

CREATE OR REPLACE FUNCTION public.signal_player(p_user uuid, p_kind text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t text;
BEGIN
  IF p_user IS NULL THEN RETURN; END IF;
  SELECT topic INTO t FROM public.player_signal_topics WHERE user_id = p_user;
  IF t IS NULL THEN RETURN; END IF;
  BEGIN
    PERFORM realtime.send(jsonb_build_object('k', p_kind), 'ping', t, false);
  EXCEPTION WHEN OTHERS THEN NULL; -- a wake-up ping must never break gameplay
  END;
END $$;
REVOKE ALL ON FUNCTION public.signal_player(uuid,text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.signal_on_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.player_id IS NOT NULL AND NEW.player_id IS DISTINCT FROM NEW.actor_id THEN
    PERFORM public.signal_player(NEW.player_id, NEW.action);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER game_audit_signal AFTER INSERT ON public.game_audit FOR EACH ROW EXECUTE FUNCTION public.signal_on_audit();

CREATE OR REPLACE FUNCTION public.signal_on_friend() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  r := COALESCE(NEW, OLD);
  PERFORM public.signal_player(r.addressee_id, 'friend');
  PERFORM public.signal_player(r.requester_id, 'friend');
  RETURN NULL;
END $$;
CREATE TRIGGER game_friends_signal AFTER INSERT OR UPDATE OR DELETE ON public.game_friends FOR EACH ROW EXECUTE FUNCTION public.signal_on_friend();

CREATE OR REPLACE FUNCTION public.signal_on_dm() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a text; b text;
BEGIN
  IF NEW.channel LIKE 'dm:%' THEN
    a := split_part(substr(NEW.channel,4),'_',1); b := split_part(substr(NEW.channel,4),'_',2);
    IF a <> NEW.sender_id::text THEN PERFORM public.signal_player(a::uuid,'dm'); END IF;
    IF b <> NEW.sender_id::text THEN PERFORM public.signal_player(b::uuid,'dm'); END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER game_chat_dm_signal AFTER INSERT ON public.game_chat_messages FOR EACH ROW EXECUTE FUNCTION public.signal_on_dm();
REVOKE ALL ON FUNCTION public.signal_on_audit(), public.signal_on_friend(), public.signal_on_dm() FROM public, anon, authenticated;