DO $$ DECLARE def text; old text; replacement text; BEGIN
SELECT pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO def;
old := '''hasGreatSale'',coalesce((s->>''hasGreatSale'')::boolean,false) OR cost>0';
replacement := '''hasGreatSale'',coalesce((s->>''hasGreatSale'')::boolean,false) OR (SELECT coalesce(sum((e->>''qty'')::numeric*(e->>''pricePct'')::numeric)/nullif(sum((e->>''qty'')::numeric),0)>=66 AND sum((e->>''qty'')::numeric*(e->>''freshness'')::numeric)/nullif(sum((e->>''qty'')::numeric),0)>=66,false) FROM jsonb_array_elements(arr) e)';
IF strpos(def,old)=0 THEN RAISE EXCEPTION 'Missing sale rating anchor'; END IF;
EXECUTE replace(def,old,replacement);
END $$;