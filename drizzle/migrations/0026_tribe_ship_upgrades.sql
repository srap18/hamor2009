CREATE OR REPLACE FUNCTION public.game_ship_capacity(b jsonb, c jsonb) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $f$
SELECT CASE
 WHEN b->>'type'='submarine' THEN CASE coalesce((b->>'upgradeLevel')::integer,1) WHEN 2 THEN 43000 WHEN 3 THEN 48000 WHEN 4 THEN 55000 WHEN 5 THEN 60000 WHEN 6 THEN 70000 ELSE 35000 END
 WHEN b->>'type' IN ('hurricane','fireship','lightning') AND coalesce((b->>'upgradeLevel')::integer,1)>=3 THEN 120000
 WHEN b->>'type' IN ('hurricane','fireship','lightning') AND coalesce((b->>'upgradeLevel')::integer,1)=2 THEN 80000
 ELSE (c->'boats'->(b->>'type')->>'capacity')::numeric END $f$;

CREATE OR REPLACE FUNCTION public.upgrade_tribe_ship(p_actor uuid, p_boat text, p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE g record; s jsonb; boats jsonb; b jsonb; idx integer := -1; i integer; lvl integer; gem text;
 m record; t record; need_don numeric; need_gems numeric; need_lvl integer; cost numeric := 8000000; have_gems numeric; r jsonb;
BEGIN
 IF EXISTS(SELECT 1 FROM game_audit WHERE request_id=p_request AND actor_id=p_actor) THEN RAISE EXCEPTION 'Duplicate request'; END IF;
 SELECT * INTO g FROM player_games WHERE user_id=p_actor FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'No game'; END IF;
 IF g.banned THEN RAISE EXCEPTION 'Account suspended'; END IF;
 s := g.state; boats := coalesce(s->'boats','[]'::jsonb);
 FOR i IN 0..jsonb_array_length(boats)-1 LOOP
  IF boats->i->>'id' = p_boat THEN idx := i; b := boats->i; EXIT; END IF;
 END LOOP;
 IF idx<0 THEN RAISE EXCEPTION 'Boat not found'; END IF;
 gem := CASE b->>'type' WHEN 'hurricane' THEN 'topaz' WHEN 'fireship' THEN 'emerald' WHEN 'lightning' THEN 'ruby' ELSE NULL END;
 IF gem IS NULL OR coalesce(b->>'rented','false')='true' THEN RAISE EXCEPTION 'Cannot upgrade'; END IF;
 IF coalesce((b->>'fishing')::boolean,false) THEN RAISE EXCEPTION 'Ship not ready'; END IF;
 lvl := coalesce((b->>'upgradeLevel')::integer,1);
 IF lvl=1 THEN need_don:=1000; need_gems:=500; need_lvl:=1;
 ELSIF lvl=2 THEN need_don:=5000; need_gems:=1000; need_lvl:=2;
 ELSE RAISE EXCEPTION 'Max level'; END IF;
 SELECT * INTO m FROM game_tribe_members WHERE player_id=p_actor FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Not in a tribe'; END IF;
 SELECT * INTO t FROM game_tribes WHERE id=m.tribe_id;
 IF coalesce(t.level,1)<need_lvl THEN RAISE EXCEPTION 'Tribe level low'; END IF;
 IF coalesce(m.donations,0)<need_don THEN RAISE EXCEPTION 'Donation low'; END IF;
 IF coalesce((s->>'coins')::numeric,0)<cost THEN RAISE EXCEPTION 'Insufficient coins'; END IF;
 have_gems := coalesce((s->'gems'->>gem)::numeric,0);
 IF have_gems<need_gems THEN RAISE EXCEPTION 'Insufficient gems'; END IF;
 b := b || jsonb_build_object('upgradeLevel',lvl+1);
 boats := jsonb_set(boats, ARRAY[idx::text], b);
 s := s || jsonb_build_object('boats',boats,'coins',(s->>'coins')::numeric-cost,'gems',coalesce(s->'gems','{}'::jsonb)||jsonb_build_object(gem,have_gems-need_gems));
 UPDATE player_games SET state=s, updated_at=now() WHERE user_id=p_actor;
 r := jsonb_build_object('newLevel',lvl+1,'newCoins',s->'coins','newGemAmount',have_gems-need_gems,'gemKey',gem);
 INSERT INTO game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'upgradeTribeShip',p_request,jsonb_build_object('boatId',p_boat,'type',b->>'type','fromLevel',lvl),r);
 RETURN r;
END $f$;
REVOKE ALL ON FUNCTION public.upgrade_tribe_ship(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upgrade_tribe_ship(uuid,text,uuid) TO service_role;