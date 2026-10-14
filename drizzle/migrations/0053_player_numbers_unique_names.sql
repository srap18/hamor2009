CREATE SEQUENCE IF NOT EXISTS public.profile_player_number_seq START 100001;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS player_number bigint;
UPDATE public.profiles p SET player_number = s.n FROM (SELECT id, nextval('public.profile_player_number_seq') AS n FROM (SELECT id FROM public.profiles WHERE player_number IS NULL ORDER BY created_at, id) o) s WHERE p.id = s.id;
ALTER TABLE public.profiles ALTER COLUMN player_number SET DEFAULT nextval('public.profile_player_number_seq');
ALTER TABLE public.profiles ALTER COLUMN player_number SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_player_number_key ON public.profiles(player_number);
CREATE OR REPLACE FUNCTION public.profile_name_key(t text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT lower(regexp_replace(btrim(coalesce(t,'')), '\s+', ' ', 'g')) $$;
-- Backfill: the oldest account keeps a shared name; later duplicates get their number appended.
UPDATE public.profiles p SET display_name = left(btrim(p.display_name), 30) || ' ' || p.player_number::text
FROM (SELECT id, row_number() OVER (PARTITION BY public.profile_name_key(display_name) ORDER BY created_at, id) AS rn FROM public.profiles) d
WHERE p.id = d.id AND d.rn > 1;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_display_name_unique ON public.profiles (public.profile_name_key(display_name));
CREATE INDEX IF NOT EXISTS profiles_display_name_prefix ON public.profiles (public.profile_name_key(display_name) text_pattern_ops);
CREATE OR REPLACE FUNCTION public.dedupe_profile_name() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF new.player_number IS NULL THEN new.player_number := nextval('public.profile_player_number_seq'); END IF;
  IF EXISTS (SELECT 1 FROM public.profiles p WHERE public.profile_name_key(p.display_name) = public.profile_name_key(new.display_name) AND p.id <> new.id) THEN
    new.display_name := left(new.display_name, 30) || ' ' || new.player_number::text;
  END IF;
  RETURN new;
END $$;
DROP TRIGGER IF EXISTS dedupe_profile_name ON public.profiles;
CREATE TRIGGER dedupe_profile_name BEFORE INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.dedupe_profile_name();