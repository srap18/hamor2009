CREATE OR REPLACE FUNCTION public.guard_profile_update() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') THEN
  NEW.id:=OLD.id; NEW.created_at:=OLD.created_at; NEW.avatar_url:=OLD.avatar_url;
  NEW.display_name:=btrim(regexp_replace(NEW.display_name,'\s+',' ','g'));
  IF char_length(NEW.display_name) NOT BETWEEN 2 AND 20 OR NEW.display_name ~ '[<>"''`&\\{}]' OR NEW.display_name ~* '(ادار|إدار|مشرف|المالك|admin|owner)' THEN
   IF NEW.display_name IS DISTINCT FROM OLD.display_name THEN RAISE EXCEPTION 'Invalid display name'; END IF;
  END IF;
  IF pg_column_size(NEW.preferences)>4096 THEN RAISE EXCEPTION 'Preferences too large'; END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_profile_update ON public.profiles;
CREATE TRIGGER guard_profile_update BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_profile_update();