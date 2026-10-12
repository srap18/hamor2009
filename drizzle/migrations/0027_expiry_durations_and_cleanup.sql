DO $mig$
DECLARE f record; src text; nsrc text;
BEGIN
  FOR f IN SELECT p.oid FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname IN ('game_transaction','game_transaction_inner','game_transaction_core') LOOP
    src := pg_get_functiondef(f.oid);
    nsrc := replace(src, '''_ownSignExpiry'',ts+259200000', '''_ownSignExpiry'',ts+172800000');
    nsrc := replace(nsrc, '''activeBgExpiryMs'',floor(extract(epoch FROM now()+interval ''24 hours'')', '''activeBgExpiryMs'',floor(extract(epoch FROM now()+interval ''7 days'')');
    IF nsrc <> src THEN EXECUTE nsrc; END IF;
  END LOOP;
END $mig$;

CREATE OR REPLACE FUNCTION public.trim_game_chat() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  DELETE FROM public.game_chat_messages WHERE channel=NEW.channel AND id < (
    SELECT id FROM public.game_chat_messages WHERE channel=NEW.channel ORDER BY id DESC OFFSET 49 LIMIT 1);
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.trim_game_chat() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trim_game_chat_after_insert ON public.game_chat_messages;
CREATE TRIGGER trim_game_chat_after_insert AFTER INSERT ON public.game_chat_messages FOR EACH ROW EXECUTE FUNCTION public.trim_game_chat();

CREATE OR REPLACE FUNCTION public.game_auto_cleanup() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  -- keep only the newest 50 messages per chat channel
  DELETE FROM public.game_chat_messages m USING (
    SELECT id, row_number() OVER (PARTITION BY channel ORDER BY id DESC) rn FROM public.game_chat_messages) x
  WHERE m.id=x.id AND x.rn>50;
  -- code attempt counters only matter for 10 minutes
  DELETE FROM public.game_code_attempts WHERE created_at < now()-interval '1 day';
  -- mutes that ended more than 30 days ago
  DELETE FROM public.game_chat_mutes WHERE muted_until < now()-interval '30 days';
END $$;
REVOKE EXECUTE ON FUNCTION public.game_auto_cleanup() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('hamour-auto-cleanup', '17 * * * *', 'SELECT public.game_auto_cleanup()');