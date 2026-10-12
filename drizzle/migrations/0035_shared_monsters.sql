CREATE TABLE public.game_shared_monsters(
  id text PRIMARY KEY, scope text NOT NULL CHECK (scope IN ('tribe','server')),
  hp numeric NOT NULL, max_hp numeric NOT NULL, kind text NOT NULL DEFAULT 'thunder',
  day text NOT NULL, defeated boolean NOT NULL DEFAULT false, defeats integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.game_monster_hits(
  monster_id text NOT NULL REFERENCES public.game_shared_monsters(id) ON DELETE CASCADE,
  day text NOT NULL, player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  damage numeric NOT NULL DEFAULT 0, hits integer NOT NULL DEFAULT 0, gift_claimed boolean NOT NULL DEFAULT false,
  PRIMARY KEY(monster_id,day,player_id));
GRANT ALL ON public.game_shared_monsters TO service_role;
GRANT ALL ON public.game_monster_hits TO service_role;
ALTER TABLE public.game_shared_monsters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_monster_hits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.shared_monster(p_actor uuid, p_scope text, p_action text, p_payload jsonb, p_request uuid, p_max_hp numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  ts numeric := floor(extract(epoch FROM clock_timestamp())*1000);
  today text := to_char((now() AT TIME ZONE 'Asia/Riyadh')::date,'YYYY-MM-DD');
  mid text; tid uuid; m public.game_shared_monsters; h public.game_monster_hits;
  s jsonb; c jsonb; b jsonb; idx integer; d jsonb; inv jsonb; key text; qty integer;
  hp numeric; dmg numeric; newhp numeric; defeated boolean; thunder boolean := false; r jsonb; cnt integer;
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
    key := p_payload->>'weaponKey'; d := c->'weapon'->key; inv := coalesce(s->'weapons','{}'); qty := coalesce((inv->>key)::integer,0);
    IF d IS NULL OR qty<1 THEN RAISE EXCEPTION 'No weapon'; END IF;
    dmg := least(m.hp, CASE WHEN key IN ('bomb_atomic','missile_explosion') THEN 210000 ELSE (d->>'damage')::numeric END);
    newhp := greatest(0,m.hp-dmg); defeated := newhp=0;
    thunder := NOT defeated AND mod(coalesce(h.hits,0)+1,2)=0;
    IF thunder THEN hp := greatest(0,hp-10000); s := jsonb_set(s,ARRAY['boats',idx::text],b||jsonb_build_object('_health',hp,'_healthTs',ts)); END IF;
    s := s||jsonb_build_object('weapons',inv||jsonb_build_object(key,qty-1));
    UPDATE public.game_shared_monsters SET hp=newhp,defeated=defeated,defeats=defeats+CASE WHEN defeated THEN 1 ELSE 0 END,updated_at=now() WHERE id=mid;
    INSERT INTO public.game_monster_hits(monster_id,day,player_id,damage,hits) VALUES(mid,m.day,p_actor,dmg,1)
      ON CONFLICT(monster_id,day,player_id) DO UPDATE SET damage=game_monster_hits.damage+dmg,hits=game_monster_hits.hits+1;
    UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_actor;
    r := jsonb_build_object('weaponsLeft',qty-1,'monsterHp',newhp,'monsterMaxHp',m.max_hp,'kind',m.kind,'defeated',defeated,'thunder',thunder,'shipHealth',hp,'shipHealthTs',ts,'scope',p_scope,'damage',dmg);
    r := r||public.credit_tribe_damage(p_actor,dmg,true);
    r := r||jsonb_build_object('state',s);
    INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'attackMonster',p_request,p_payload||jsonb_build_object('scope',p_scope,'monster',mid),r-'state');
    RETURN r;
  ELSIF p_action='claim' THEN
    IF NOT m.defeated OR h.player_id IS NULL OR h.damage<=0 OR h.gift_claimed THEN RAISE EXCEPTION 'No gift'; END IF;
    inv := coalesce(s->'weapons','{}'); inv := inv||jsonb_build_object('bomb_atomic',coalesce((inv->>'bomb_atomic')::integer,0)+1);
    s := s||jsonb_build_object('weapons',inv);
    UPDATE public.game_monster_hits SET gift_claimed=true WHERE monster_id=mid AND day=m.day AND player_id=p_actor;
    UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_actor;
    r := jsonb_build_object('gift',jsonb_build_array(jsonb_build_object('type','weapon','key','bomb_atomic','amount',1)),'state',s);
    INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'claimMonsterGift',p_request,jsonb_build_object('scope',p_scope,'monster',mid),r-'state');
    RETURN r;
  END IF;
  SELECT count(*) INTO cnt FROM public.game_monster_hits WHERE monster_id=mid AND day=m.day AND damage>0;
  RETURN jsonb_build_object('kind',m.kind,'hp',m.hp,'maxHp',m.max_hp,'defeated',m.defeated,'scope',p_scope,
    'giftAvailable', CASE WHEN m.defeated THEN (h.player_id IS NOT NULL AND h.damage>0 AND NOT h.gift_claimed) ELSE true END,
    'participants',cnt,'myDamage',coalesce(h.damage,0),'serverNow',ts);
END $$;
REVOKE ALL ON FUNCTION public.shared_monster(uuid,text,text,jsonb,uuid,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shared_monster(uuid,text,text,jsonb,uuid,numeric) TO service_role;