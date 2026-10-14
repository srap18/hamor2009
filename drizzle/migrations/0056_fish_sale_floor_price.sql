DO $mig$
DECLARE src text;
BEGIN
 src:=pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure);
 IF position($q$available:=round(qty*(c->'fishPrices'->>key)::numeric*elapsed/100);$q$ IN src)=0 THEN RAISE EXCEPTION 'pattern missing'; END IF;
 src:=replace(src,$q$available:=round(qty*(c->'fishPrices'->>key)::numeric*elapsed/100);$q$,$q$available:=floor(qty*(c->'fishPrices'->>key)::numeric*elapsed/100);$q$);
 EXECUTE src;
END $mig$;