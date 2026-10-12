CREATE OR REPLACE FUNCTION public.game_tribe_level_from_donation()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  NEW.level := greatest(coalesce(NEW.level,1), CASE WHEN NEW.donation>=100000 THEN 3 WHEN NEW.donation>=10000 THEN 2 ELSE 1 END);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS game_tribe_level_up ON public.game_tribes;
CREATE TRIGGER game_tribe_level_up BEFORE INSERT OR UPDATE OF donation, level ON public.game_tribes
FOR EACH ROW EXECUTE FUNCTION public.game_tribe_level_from_donation();
UPDATE public.game_tribes SET level=level WHERE donation>=10000;

DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure);
  IF position('ban:=random()<0.9;' in d)=0 THEN RAISE EXCEPTION 'upgrade line not found'; END IF;
  d := replace(d, 'ban:=random()<0.9;', 'ban:=random()<CASE coalesce((b->>''upgradeLevel'')::integer,1) WHEN 1 THEN 0.7 WHEN 2 THEN 0.55 WHEN 3 THEN 0.4 WHEN 4 THEN 0.25 ELSE 0.15 END;');
  EXECUTE d;
END $$;