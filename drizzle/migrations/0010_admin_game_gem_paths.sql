CREATE FUNCTION public.admin_currency_value(s jsonb,k text) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN k IN ('topaz','ruby','emerald') THEN coalesce((s->'gems'->>k)::numeric,0) ELSE coalesce((s->>k)::numeric,0) END $$;
CREATE FUNCTION public.admin_currency_set(s jsonb,k text,n numeric) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN k IN ('topaz','ruby','emerald') THEN s||jsonb_build_object('gems',coalesce(s->'gems','{}')||jsonb_build_object(k,n)) ELSE s||jsonb_build_object(k,n) END $$;
REVOKE ALL ON FUNCTION public.admin_currency_value(jsonb,text),public.admin_currency_set(jsonb,text,numeric) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.admin_currency_value(jsonb,text),public.admin_currency_set(jsonb,text,numeric) TO service_role;
DO $$ DECLARE def text; BEGIN
SELECT pg_get_functiondef('public.admin_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO def;
def:=replace(def,'''coins'',''balance'',''diamond'',''ruby'',''emerald'',''sapphire''','''coins'',''balance'',''topaz'',''ruby'',''emerald''');
def:=replace(def,'old_n:=coalesce((s->>k)::numeric,0);','old_n:=public.admin_currency_value(s,k);');
def:=replace(def,'s:=s||jsonb_build_object(k,n);','s:=public.admin_currency_set(s,k,n);'); EXECUTE def;
SELECT pg_get_functiondef('public.claim_game_event(uuid,uuid,uuid)'::regprocedure) INTO def;
def:=replace(def,'value:=coalesce((s->>k)::numeric,0)+n;','value:=public.admin_currency_value(s,k)+n;');
def:=replace(def,'s:=s||jsonb_build_object(k,value);','s:=public.admin_currency_set(s,k,value);'); EXECUTE def;
END $$;