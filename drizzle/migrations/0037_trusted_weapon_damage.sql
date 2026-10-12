DO $do$
DECLARE src text;
BEGIN
  src := pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure);
  IF position('d:=c->''weapon''->key' IN src) = 0 THEN RAISE EXCEPTION 'pattern not found'; END IF;
  src := replace(src, 'd:=c->''weapon''->key', 'd:=public.game_weapon_definition(key,c)');
  EXECUTE src;
  src := pg_get_functiondef('public.shared_monster(uuid,text,text,jsonb,uuid,numeric)'::regprocedure);
  src := replace(src, 'd := c->''weapon''->key', 'd := public.game_weapon_definition(key,c)');
  EXECUTE src;
END $do$;