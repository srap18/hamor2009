CREATE OR REPLACE FUNCTION public.game_fish_quality(zero_ms numeric, now_ms numeric) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT least(100,greatest(0,(zero_ms-now_ms)/3600000.0)) $$;

CREATE OR REPLACE FUNCTION public.game_fish_freshness(s jsonb, k text, now_ms numeric) RETURNS numeric LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT coalesce(round(sum((b->>0)::numeric*public.game_fish_quality((b->>1)::numeric,now_ms))/nullif(sum((b->>0)::numeric),0),2),100)
 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(s->'fishBatches'->k)='array' THEN s->'fishBatches'->k ELSE '[]'::jsonb END) b
 WHERE (b->>1)::numeric>now_ms $$;

-- Batches per fish type: [qty, ms when quality reaches 0]. Stock gains become fresh batches,
-- stock losses remove proportionally (keeps average quality), expired batches are removed alone.
CREATE OR REPLACE FUNCTION public.game_fish_reconcile(s jsonb, now_ms numeric) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE c jsonb; k text; bs jsonb; nb jsonb; b jsonb; stock numeric; tot numeric; expired numeric; keep numeric; f numeric; i int; n int; fr jsonb:='{}'; batches jsonb:='{}'; sq numeric; sw numeric;
BEGIN
 SELECT data->'fishPrices' INTO c FROM public.game_catalog WHERE id='original';
 IF c IS NULL OR s IS NULL OR jsonb_typeof(s)<>'object' THEN RETURN s; END IF;
 FOR k IN SELECT jsonb_object_keys(c) LOOP
  stock:=greatest(0,coalesce((s->>k)::numeric,0));
  bs:=coalesce(s->'fishBatches'->k,'[]'); IF jsonb_typeof(bs)<>'array' THEN bs:='[]'; END IF;
  nb:='[]'; expired:=0; tot:=0;
  FOR b IN SELECT * FROM jsonb_array_elements(bs) LOOP
   IF (b->>1)::numeric<=now_ms THEN expired:=expired+(b->>0)::numeric;
   ELSIF (b->>0)::numeric>0 THEN nb:=nb||jsonb_build_array(b); tot:=tot+(b->>0)::numeric; END IF;
  END LOOP;
  IF expired>0 THEN stock:=greatest(0,stock-expired); s:=s||jsonb_build_object(k,stock); END IF;
  IF stock>tot THEN
   n:=jsonb_array_length(nb);
   IF n>0 AND abs((nb->(n-1)->>1)::numeric-(now_ms+360000000))<3600000 THEN
    nb:=jsonb_set(nb,ARRAY[(n-1)::text],jsonb_build_array((nb->(n-1)->>0)::numeric+stock-tot,now_ms+360000000));
   ELSE nb:=nb||jsonb_build_array(jsonb_build_array(stock-tot,now_ms+360000000)); END IF;
  ELSIF stock<tot THEN
   n:=jsonb_array_length(nb); bs:='[]'; keep:=0;
   FOR i IN 0..n-1 LOOP f:=floor((nb->i->>0)::numeric*stock/tot); bs:=bs||jsonb_build_array(jsonb_build_array(f,(nb->i->>1)::numeric)); keep:=keep+f; END LOOP;
   i:=n-1; WHILE keep<stock AND i>=0 LOOP f:=least(1,stock-keep); bs:=jsonb_set(bs,ARRAY[i::text,'0'],to_jsonb((bs->i->>0)::numeric+f)); keep:=keep+f; i:=i-1; END LOOP;
   nb:='[]'; FOR b IN SELECT * FROM jsonb_array_elements(bs) LOOP IF (b->>0)::numeric>0 THEN nb:=nb||jsonb_build_array(b); END IF; END LOOP;
  END IF;
  -- Bound list size by merging the two oldest batches (quantity-weighted).
  WHILE jsonb_array_length(nb)>24 LOOP
   sq:=(nb->0->>0)::numeric+(nb->1->>0)::numeric; sw:=((nb->0->>0)::numeric*(nb->0->>1)::numeric+(nb->1->>0)::numeric*(nb->1->>1)::numeric)/sq;
   nb:=jsonb_build_array(jsonb_build_array(sq,round(sw)))||(nb-0-0);
  END LOOP;
  IF jsonb_array_length(nb)>0 THEN batches:=batches||jsonb_build_object(k,nb); END IF;
  fr:=fr||jsonb_build_object(k,public.game_fish_freshness(jsonb_build_object('fishBatches',jsonb_build_object(k,nb)),k,now_ms));
 END LOOP;
 RETURN s||jsonb_build_object('fishBatches',batches,'freshness',coalesce(CASE WHEN jsonb_typeof(s->'freshness')='object' THEN s->'freshness' END,'{}')||fr,'sardinesFreshness',fr->'sardines','_freshDecayTs',now_ms);
END $$;

CREATE OR REPLACE FUNCTION public.game_fish_state_trigger() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.state:=public.game_fish_reconcile(NEW.state,floor(extract(epoch FROM clock_timestamp())*1000)); RETURN NEW; END $$;

-- Backfill existing stock: each fish type starts with the quality of its last recorded catch.
UPDATE public.player_games g SET state=g.state||jsonb_build_object('fishBatches',coalesce((
 SELECT jsonb_object_agg(k,jsonb_build_array(jsonb_build_array((g.state->>k)::numeric,
   floor(extract(epoch FROM coalesce(
     (SELECT max(a.created_at) FROM public.game_audit a WHERE a.player_id=g.user_id AND a.action IN ('finishTrip','finishTribeShipTrip','finishSteal') AND a.result->>'fishType'=k),
     (SELECT max(a.created_at) FROM public.game_audit a WHERE a.player_id=g.user_id AND a.action IN ('finishTrip','finishTribeShipTrip','finishSteal')),
     g.updated_at))*1000)+360000000)))
 FROM (SELECT jsonb_object_keys(data->'fishPrices') k FROM public.game_catalog WHERE id='original') ks
 WHERE coalesce((g.state->>k)::numeric,0)>0),'{}'::jsonb))
WHERE NOT (g.state ? 'fishBatches');

CREATE TRIGGER game_fish_state BEFORE INSERT OR UPDATE OF state ON public.player_games FOR EACH ROW EXECUTE FUNCTION public.game_fish_state_trigger();

CREATE OR REPLACE FUNCTION public.game_fish_augment(r jsonb, p_player uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cur jsonb;
BEGIN
 SELECT state INTO cur FROM public.player_games WHERE user_id=p_player;
 IF cur IS NULL OR r IS NULL OR jsonb_typeof(r)<>'object' THEN RETURN r; END IF;
 IF jsonb_typeof(r->'state')='object' THEN r:=jsonb_set(r,'{state}',(r->'state')||jsonb_build_object('fishBatches',cur->'fishBatches','freshness',cur->'freshness','sardinesFreshness',cur->'sardinesFreshness','_freshDecayTs',cur->'_freshDecayTs')); END IF;
 IF r ? 'fishType' AND r ? 'freshness' THEN r:=r||jsonb_build_object('freshness',coalesce(cur->'freshness'->(r->>'fishType'),'100'::jsonb)); END IF;
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.game_fish_augment(jsonb,uuid) FROM PUBLIC, anon, authenticated;

DO $mig$
DECLARE src text;
BEGIN
 src:=pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure);
 IF position($q$available:=round(qty*(c->'fishPrices'->>key)::numeric); cost:=cost+available;$q$ IN src)=0 THEN RAISE EXCEPTION 'sell pattern missing'; END IF;
 src:=replace(src,$q$available:=round(qty*(c->'fishPrices'->>key)::numeric); cost:=cost+available;$q$,
  $q$elapsed:=public.game_fish_freshness(s,key,floor(extract(epoch FROM clock_timestamp())*1000)); available:=round(qty*(c->'fishPrices'->>key)::numeric*elapsed/100); cost:=cost+available;$q$);
 src:=replace(src,$q$'price',c->'fishPrices'->key,'freshness',100,'pricePct',100$q$,$q$'price',c->'fishPrices'->key,'freshness',elapsed,'pricePct',100$q$);
 EXECUTE src;
 src:=pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure);
 IF position($q$r:=public.game_transaction_core(p_actor,p_player,p_action,p_payload,p_request);$q$ IN src)=0 OR position($q$END IF; RETURN r; END IF;$q$ IN src)=0 THEN RAISE EXCEPTION 'wrapper pattern missing'; END IF;
 src:=replace(src,$q$r:=public.game_transaction_core(p_actor,p_player,p_action,p_payload,p_request);$q$,
  $q$IF NOT EXISTS(SELECT 1 FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request) THEN UPDATE public.player_games SET state=state WHERE user_id=p_player; END IF;
r:=public.game_transaction_core(p_actor,p_player,p_action,p_payload,p_request);$q$);
 src:=replace(src,$q$END IF; RETURN r; END IF;$q$,$q$END IF; RETURN public.game_fish_augment(r,p_player); END IF;$q$);
 src:=regexp_replace(src,E'\nRETURN r;\nEND \\$function\\$',E'\nRETURN public.game_fish_augment(r,p_player);\nEND $function$');
 EXECUTE src;
END $mig$;