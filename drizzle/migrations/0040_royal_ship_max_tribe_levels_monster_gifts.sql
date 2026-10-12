CREATE OR REPLACE FUNCTION public.game_tribe_level_from_donation()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  NEW.level := greatest(coalesce(NEW.level,1), CASE WHEN NEW.donation>=12000000 THEN 10 WHEN NEW.donation>=8000000 THEN 9 WHEN NEW.donation>=5000000 THEN 8 WHEN NEW.donation>=3000000 THEN 7 WHEN NEW.donation>=1500000 THEN 6 WHEN NEW.donation>=700000 THEN 5 WHEN NEW.donation>=300000 THEN 4 WHEN NEW.donation>=100000 THEN 3 WHEN NEW.donation>=10000 THEN 2 ELSE 1 END);
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.game_ship_capacity(b jsonb, c jsonb)
 RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $function$
SELECT CASE
 WHEN b->>'type'='submarine' THEN CASE coalesce((b->>'upgradeLevel')::integer,1) WHEN 2 THEN 43000 WHEN 3 THEN 48000 WHEN 4 THEN 55000 WHEN 5 THEN 60000 WHEN 6 THEN 70000 ELSE 35000 END
 WHEN b->>'type' IN ('hurricane','fireship','lightning') AND coalesce((b->>'upgradeLevel')::integer,1)>=2 THEN CASE least(coalesce((b->>'upgradeLevel')::integer,1),6) WHEN 2 THEN 80000 WHEN 3 THEN 120000 WHEN 4 THEN 150000 WHEN 5 THEN 180000 ELSE 220000 END
 ELSE (c->'boats'->(b->>'type')->>'capacity')::numeric END $function$;

CREATE OR REPLACE FUNCTION public.upgrade_tribe_ship(p_actor uuid, p_boat text, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE g record; s jsonb; boats jsonb; b jsonb; idx integer := -1; i integer; lvl integer; gem text;
 m record; t record; need_don numeric; need_gems numeric; need_lvl integer; cost numeric; have_gems numeric; r jsonb;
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
 IF lvl=1 THEN need_don:=1000; need_gems:=500; need_lvl:=1; cost:=8000000;
 ELSIF lvl=2 THEN need_don:=5000; need_gems:=1000; need_lvl:=2; cost:=8000000;
 ELSIF lvl=3 THEN need_don:=15000; need_gems:=2000; need_lvl:=3; cost:=10000000;
 ELSIF lvl=4 THEN need_don:=30000; need_gems:=3000; need_lvl:=4; cost:=12000000;
 ELSIF lvl=5 THEN need_don:=50000; need_gems:=5000; need_lvl:=5; cost:=15000000;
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
END $function$;

CREATE OR REPLACE FUNCTION public.shared_monster(p_actor uuid, p_scope text, p_action text, p_payload jsonb, p_request uuid, p_max_hp numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  ts numeric := floor(extract(epoch FROM clock_timestamp())*1000);
  today text := to_char((now() AT TIME ZONE 'Asia/Riyadh')::date,'YYYY-MM-DD');
  mid text; tid uuid; m public.game_shared_monsters; h public.game_monster_hits;
  s jsonb; c jsonb; b jsonb; idx integer; d jsonb; inv jsonb; key text; qty integer;
  gifts jsonb; gi jsonb; given jsonb := '[]'::jsonb; hp numeric; dmg numeric; newhp numeric; v_def boolean; thunder boolean := false; r jsonb; cnt integer;
BEGIN
  IF auth.role()<>'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF p_scope NOT IN ('tribe','server') OR p_action NOT IN ('get','attack','claim') THEN RAISE EXCEPTION 'Invalid request'; END IF;
  IF p_scope='tribe' THEN
    SELECT tribe_id INTO tid FROM public.game_tribe_members WHERE player_id=p_actor;
    IF tid IS NULL THEN RAISE EXCEPTION 'Not in a tribe'; END IF;
    mid := 'tribe:'||tid;
  ELSE mid := 'server'; END IF;
  INSERT INTO public.game_shared_monsters(id,scope,hp,max_hp,day) VALUES(mid,p_scope,p_max_hp,p_max_hp,today) ON CONFLICT DO NOTHING;
  IF p_action<>'get' THEN
    SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
    IF FOUND THEN RETURN r; END IF;
    PERFORM 1 FROM public.player_games WHERE user_id=p_actor FOR UPDATE;
    SELECT state INTO s FROM public.player_games WHERE user_id=p_actor AND NOT banned;
    IF s IS NULL THEN RAISE EXCEPTION 'Account suspended'; END IF;
    SELECT * INTO m FROM public.game_shared_monsters WHERE id=mid FOR UPDATE;
    IF (SELECT count(*) FROM public.game_audit WHERE actor_id=p_actor AND created_at>now()-interval '1 minute')>=60 THEN RAISE EXCEPTION 'Too many requests'; END IF;
  ELSE
    SELECT * INTO m FROM public.game_shared_monsters WHERE id=mid;
  END IF;
  IF m.day<>today THEN
    IF m.defeated THEN
      m.kind := CASE WHEN m.kind='thunder' THEN 'dragon' ELSE 'thunder' END;
      m.max_hp := p_max_hp; m.hp := p_max_hp; m.defeated := false;
    END IF;
    m.day := today;
    IF p_action<>'get' THEN UPDATE public.game_shared_monsters SET kind=m.kind,max_hp=m.max_hp,hp=m.hp,defeated=m.defeated,day=m.day,updated_at=now() WHERE id=mid; END IF;
  END IF;
  SELECT * INTO h FROM public.game_monster_hits WHERE monster_id=mid AND day=m.day AND player_id=p_actor;
  IF p_action='attack' THEN
    IF m.defeated THEN RAISE EXCEPTION 'Monster already defeated'; END IF;
    IF EXISTS(SELECT 1 FROM public.game_audit WHERE actor_id=p_actor AND action='attackMonster' AND created_at>now()-interval '2 seconds') THEN RAISE EXCEPTION 'Too fast'; END IF;
    SELECT data INTO c FROM public.game_catalog WHERE id='original';
    SELECT value,(ordinality-1)::integer INTO b,idx FROM jsonb_array_elements(s->'boats') WITH ORDINALITY WHERE value->>'id'=p_payload->>'boatId';
    IF b IS NULL THEN RAISE EXCEPTION 'Ship not on record'; END IF;
    hp := public.game_ship_health(b,c);
    IF coalesce((b->>'fishing')::boolean,false) OR hp<public.game_ship_capacity(b,c)*0.1 THEN RAISE EXCEPTION 'Ship not ready'; END IF;
    key := p_payload->>'weaponKey'; d := public.game_weapon_definition(key,c); inv := coalesce(s->'weapons','{}'); qty := coalesce((inv->>key)::integer,0);
    IF d IS NULL OR qty<1 THEN RAISE EXCEPTION 'No weapon'; END IF;
    dmg := least(m.hp, CASE WHEN key IN ('bomb_atomic','missile_explosion') THEN 210000 ELSE (d->>'damage')::numeric END);
    newhp := greatest(0,m.hp-dmg); v_def := newhp=0;
    thunder := NOT v_def AND mod(coalesce(h.hits,0)+1,2)=0;
    IF thunder THEN hp := greatest(0,hp-10000); s := jsonb_set(s,ARRAY['boats',idx::text],b||jsonb_build_object('_health',hp,'_healthTs',ts)); END IF;
    s := s||jsonb_build_object('weapons',inv||jsonb_build_object(key,qty-1));
    UPDATE public.game_shared_monsters SET hp=newhp,defeated=v_def,defeats=defeats+CASE WHEN v_def THEN 1 ELSE 0 END,updated_at=now() WHERE id=mid;
    INSERT INTO public.game_monster_hits(monster_id,day,player_id,damage,hits) VALUES(mid,m.day,p_actor,dmg,1)
      ON CONFLICT(monster_id,day,player_id) DO UPDATE SET damage=game_monster_hits.damage+dmg,hits=game_monster_hits.hits+1;
    UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_actor;
    r := jsonb_build_object('weaponsLeft',qty-1,'monsterHp',newhp,'monsterMaxHp',m.max_hp,'kind',m.kind,'defeated',v_def,'thunder',thunder,'shipHealth',hp,'shipHealthTs',ts,'scope',p_scope,'damage',dmg);
    r := r||public.credit_tribe_damage(p_actor,dmg,true);
    r := r||jsonb_build_object('state',s);
    INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'attackMonster',p_request,p_payload||jsonb_build_object('scope',p_scope,'monster',mid),r-'state');
    RETURN r;
  ELSIF p_action='claim' THEN
    IF NOT m.defeated OR h.player_id IS NULL OR h.damage<=0 OR h.gift_claimed THEN RAISE EXCEPTION 'No gift'; END IF;
    gifts := CASE WHEN jsonb_typeof(p_payload->'gift')='array' AND jsonb_array_length(p_payload->'gift') BETWEEN 1 AND 10 THEN p_payload->'gift' ELSE '[{"type":"weapon","key":"bomb_atomic","amount":1}]'::jsonb END;
    SELECT data INTO c FROM public.game_catalog WHERE id='original';
    FOR gi IN SELECT * FROM jsonb_array_elements(gifts) LOOP
      key := gi->>'key'; qty := greatest(1,least(coalesce((gi->>'amount')::numeric,1),1000000000))::bigint;
      IF gi->>'type'='weapon' AND c->'weapon'->key IS NOT NULL THEN
        inv := coalesce(s->'weapons','{}'); s := s||jsonb_build_object('weapons',inv||jsonb_build_object(key,coalesce((inv->>key)::bigint,0)+least(qty,100000)));
      ELSIF gi->>'type'='repair' AND c->'toolbox'->key IS NOT NULL THEN
        inv := coalesce(s->'repairItems','{}'); s := s||jsonb_build_object('repairItems',inv||jsonb_build_object(key,coalesce((inv->>key)::bigint,0)+least(qty,100000)));
      ELSIF gi->>'type'='coins' THEN
        s := s||jsonb_build_object('coins',coalesce((s->>'coins')::numeric,0)+qty);
      ELSIF gi->>'type'='gem' AND key IN ('topaz','ruby','emerald') THEN
        inv := coalesce(s->'gems','{}'); s := s||jsonb_build_object('gems',inv||jsonb_build_object(key,coalesce((inv->>key)::numeric,0)+least(qty,1000000)));
      ELSE CONTINUE; END IF;
      given := given||jsonb_build_array(jsonb_build_object('type',gi->>'type','key',key,'amount',qty));
    END LOOP;
    UPDATE public.game_monster_hits SET gift_claimed=true WHERE monster_id=mid AND day=m.day AND player_id=p_actor;
    UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_actor;
    r := jsonb_build_object('gift',given,'state',s);
    INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'claimMonsterGift',p_request,jsonb_build_object('scope',p_scope,'monster',mid),r-'state');
    RETURN r;
  END IF;
  SELECT count(*) INTO cnt FROM public.game_monster_hits WHERE monster_id=mid AND day=m.day AND damage>0;
  RETURN jsonb_build_object('kind',m.kind,'hp',m.hp,'maxHp',m.max_hp,'defeated',m.defeated,'scope',p_scope,
    'giftAvailable', CASE WHEN m.defeated THEN (h.player_id IS NOT NULL AND h.damage>0 AND NOT h.gift_claimed) ELSE true END,
    'participants',cnt,'myDamage',coalesce(h.damage,0),'serverNow',ts);
END $function$;
UPDATE public.game_tribes SET donation=donation WHERE donation>=300000;