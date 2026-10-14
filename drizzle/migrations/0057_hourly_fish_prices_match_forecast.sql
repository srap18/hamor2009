CREATE OR REPLACE FUNCTION public.game_seeded01(p_seed text)
RETURNS double precision LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $$
DECLARE h bigint; m numeric := 4294967296; i integer;
BEGIN
  h := (1779033703::bigint # length(p_seed)::bigint) & 4294967295;
  FOR i IN 1..length(p_seed) LOOP
    h := ((((h # ascii(substr(p_seed,i,1))::bigint)::numeric * 3432918353) % m))::bigint;
    h := ((h << 13) & 4294967295) | (h >> 19);
  END LOOP;
  h := (((h # (h >> 16))::numeric * 2246822507) % m)::bigint;
  h := (((h # (h >> 13))::numeric * 3266489909) % m)::bigint;
  h := h # (h >> 16);
  RETURN h::double precision / 4294967295::double precision;
END $$;

CREATE OR REPLACE FUNCTION public.game_fish_hour_price(p_catalog jsonb, p_key text, p_hour integer)
RETURNS numeric LANGUAGE plpgsql STABLE SET search_path TO 'public' AS $$
DECLARE lo double precision; hi double precision; v double precision;
BEGIN
  IF p_catalog->'fishPriceRanges'->p_key IS NULL THEN RETURN (p_catalog->'fishPrices'->>p_key)::numeric; END IF;
  lo := (p_catalog->'fishPriceRanges'->p_key->>0)::double precision;
  hi := (p_catalog->'fishPriceRanges'->p_key->>1)::double precision;
  v := lo + public.game_seeded01(p_key || '_h' || p_hour) * (hi - lo);
  RETURN round(v::numeric, 2);
END $$;

CREATE OR REPLACE FUNCTION public.game_refresh_fish_prices()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c jsonb; hr integer := extract(hour FROM clock_timestamp() AT TIME ZONE 'Asia/Riyadh')::integer; np jsonb := '{}'; k text;
BEGIN
  SELECT data INTO c FROM public.game_catalog WHERE id='original' FOR UPDATE;
  IF c IS NULL OR c->'fishPriceRanges' IS NULL THEN RETURN; END IF;
  FOR k IN SELECT jsonb_object_keys(c->'fishPrices') LOOP
    np := np || jsonb_build_object(k, public.game_fish_hour_price(c, k, hr));
  END LOOP;
  UPDATE public.game_catalog SET data = data || jsonb_build_object('fishPrices', np, 'fishPriceHour', hr) WHERE id='original';
END $$;

REVOKE ALL ON FUNCTION public.game_seeded01(text), public.game_fish_hour_price(jsonb,text,integer), public.game_refresh_fish_prices() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.game_seeded01(text), public.game_fish_hour_price(jsonb,text,integer), public.game_refresh_fish_prices() TO service_role;

UPDATE public.game_catalog SET data = data || jsonb_build_object('fishPriceRanges', '{"cod":[1.15,5.8],"carp":[0.9,3.5],"crab":[0.95,3.8],"tuna":[1.1,3.11],"krill":[2.05,7],"shark":[4,21],"shour":[2.1,4.3],"squid":[0.98,12],"hamour":[0.7,3.35],"oyster":[2.3,4.02],"salmon":[1.2,4.12],"shrimp":[3.2,6.28],"silver":[1,4.15],"lobster":[3.1,7],"sawfish":[5,11],"flatfish":[2.4,3.99],"kingfish":[2.8,4.31],"longnose":[3.38,7],"molamola":[8.7,10.9],"sardines":[0.4,2.9],"seaDevil":[3.49,12],"seaSnake":[2,9],"seahorse":[3.09,6.01],"starfish":[1.43,3.99],"sturgeon":[0.52,3.12],"wildfish":[1.9,5.3],"jellyfish":[0.7,7.5],"deepmonster":[0.48,6],"leapingTuna":[7.5,11.49],"predatoreel":[0.9,5.4],"chinesewhale":[9,32],"giantMackerel":[5.11,13]}'::jsonb) WHERE id='original';

SELECT public.game_refresh_fish_prices();
SELECT cron.schedule('refresh-fish-prices-hourly', '0 * * * *', 'SELECT public.game_refresh_fish_prices()');