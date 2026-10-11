CREATE OR REPLACE FUNCTION public.game_ship_capacity(b jsonb,c jsonb) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN b->>'type'='submarine' THEN CASE coalesce((b->>'upgradeLevel')::integer,1) WHEN 2 THEN 43000 WHEN 3 THEN 48000 WHEN 4 THEN 55000 WHEN 5 THEN 60000 WHEN 6 THEN 70000 ELSE 35000 END ELSE (c->'boats'->(b->>'type')->>'capacity')::numeric END $$;
CREATE OR REPLACE FUNCTION public.game_ship_health(b jsonb,c jsonb) RETURNS numeric LANGUAGE sql STABLE SET search_path=public AS $$ SELECT least(public.game_ship_capacity(b,c),greatest(0,coalesce((b->>'_health')::numeric,public.game_ship_capacity(b,c)))+CASE WHEN b->>'_healthTs' IS NULL THEN 0 ELSE greatest(0,extract(epoch FROM now())-(b->>'_healthTs')::numeric/1000)*CASE WHEN public.game_ship_capacity(b,c)<5000 THEN public.game_ship_capacity(b,c)/14400 ELSE 1000.0/3600 END END) $$;
DO $$ DECLARE def text; BEGIN
SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO def;
def:=replace(def,'FUNCTION public.game_transaction(', 'FUNCTION public.game_transaction_core(');
def:=replace(def,'key:=coalesce(d->''fishTypes''', 'IF public.game_ship_health(b,c)<public.game_ship_capacity(b,c)*0.1 THEN RAISE EXCEPTION ''Low ship health''; END IF; key:=coalesce(d->''fishTypes''');
def:=replace(def,'''_tripEffectiveCap'',(d->>''capacity'')::integer','''_tripEffectiveCap'',floor(public.game_ship_health(b,c))');
def:=replace(def,'''effectiveCap'',d->''capacity''','''effectiveCap'',b->''_tripEffectiveCap''');
def:=replace(def,'''_tripFishType'',key)', '''_tripFishType'',key,''_tripSailor'',coalesce((b->>''sailorUntil'')::numeric,0)>extract(epoch FROM now())*1000)');
def:=replace(def,'available:=coalesce((b->>''_health'')::numeric,(d->>''capacity'')::numeric); IF available>=(d->>''capacity'')::numeric', 'available:=public.game_ship_health(b,c); IF available>=public.game_ship_capacity(b,c)');
def:=replace(def,'available:=least((d->>''capacity'')::numeric,available+cost)', 'available:=least(public.game_ship_capacity(b,c),available+cost)');
EXECUTE def; END $$;
REVOKE ALL ON FUNCTION public.game_transaction_core(uuid,uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.game_transaction_core(uuid,uuid,text,jsonb,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.game_transaction(p_actor uuid,p_player uuid,p_action text,p_payload jsonb,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c jsonb; s jsonb; t jsonb; b jsonb; r jsonb; inv jsonb; arr jsonb; m jsonb; d jsonb; key text; flag text; target uuid; idx integer; qty integer; cap numeric; hp numeric; dmg numeric; total numeric:=0; ts numeric:=floor(extract(epoch FROM now())*1000); until_ms numeric; defeated boolean; thunder boolean:=false; today text:=to_char(now() AT TIME ZONE 'Asia/Riyadh','YYYY-MM-DD'); a_name text;
BEGIN
IF auth.role()<>'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
IF p_actor<>p_player AND NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
SELECT data INTO c FROM public.game_catalog WHERE id='original';
IF p_action NOT IN ('useCrew','applyAttack','attackMonster','getTribeMonster','claimMonsterGift','triggerAttackSign','useCrewOnFriend','repairFriendBoat','renameBoat') THEN
r:=public.game_transaction_core(p_actor,p_player,p_action,p_payload,p_request);
IF p_action IN ('purchaseItem','spendCoins') AND p_payload->>'itemType'='crew' AND p_payload->>'itemKey'='crewPack' THEN
s:=r->'state'; inv:=s->'crew';qty:=coalesce((p_payload->>'qty')::integer,1); inv:=inv||jsonb_build_object('crewPack',greatest(0,coalesce((inv->>'crewPack')::integer,0)-qty));
FOREACH key IN ARRAY ARRAY['sailor','murshid','lucky'] LOOP inv:=inv||jsonb_build_object(key,coalesce((inv->>key)::integer,0)+qty); END LOOP;
s:=s||jsonb_build_object('crew',inv);UPDATE public.player_games SET state=s WHERE user_id=p_player;r:=r||jsonb_build_object('state',s);UPDATE public.game_audit SET result=r WHERE actor_id=p_actor AND request_id=p_request;
END IF; RETURN r; END IF;
IF p_actor<>p_player THEN RAISE EXCEPTION 'Forbidden'; END IF;
target:=CASE WHEN p_action IN ('applyAttack','triggerAttackSign','useCrewOnFriend','repairFriendBoat') THEN (p_payload->>'targetUid')::uuid ELSE p_player END;
IF target IS NULL OR (target=p_player AND p_action IN ('applyAttack','triggerAttackSign','useCrewOnFriend','repairFriendBoat')) THEN RAISE EXCEPTION 'Invalid target'; END IF;
INSERT INTO public.player_games(user_id,state) VALUES(p_player,c->'initial') ON CONFLICT DO NOTHING;
PERFORM user_id FROM public.player_games WHERE user_id IN (p_player,target) ORDER BY user_id FOR UPDATE;
SELECT state INTO s FROM public.player_games WHERE user_id=p_player AND NOT banned; IF s IS NULL THEN RAISE EXCEPTION 'Account suspended'; END IF;
SELECT state INTO t FROM public.player_games WHERE user_id=target AND NOT banned; IF t IS NULL THEN RAISE EXCEPTION 'Player unavailable'; END IF;
SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
IF FOUND THEN RETURN r; END IF;
IF p_action<>'getTribeMonster' AND (SELECT count(*) FROM public.game_audit WHERE actor_id=p_actor AND created_at>now()-interval '1 minute')>=60 THEN RAISE EXCEPTION 'Too many requests'; END IF;
IF p_action IN ('useCrew','useCrewOnFriend') THEN
key:=p_payload->>'key';inv:=coalesce(s->'crew','{}');qty:=coalesce((inv->>key)::integer,0);
IF qty<1 OR key NOT IN ('sailor','murshid','lucky','police','thief','fishTrader') THEN RAISE EXCEPTION 'Missing crew'; END IF;
until_ms:=ts+CASE WHEN key IN ('police','thief','fishTrader') THEN 72000000 ELSE 86400000 END;
IF key='fishTrader' THEN
IF p_action<>'useCrew' OR coalesce((s->>'fishTraderExpiry')::numeric,0)>ts THEN RAISE EXCEPTION 'Already active'; END IF;
s:=s||jsonb_build_object('fishTraderExpiry',until_ms);r:=jsonb_build_object('fishTraderExpiry',until_ms);
ELSE
SELECT value,(ordinality-1)::integer INTO b,idx FROM jsonb_array_elements(t->'boats') WITH ORDINALITY WHERE value->>'id'=p_payload->>'boatId'; IF b IS NULL THEN RAISE EXCEPTION 'Boat not found'; END IF;
IF coalesce((b->>(key||'Until'))::numeric,0)>ts THEN RAISE EXCEPTION 'Already active'; END IF;
flag:='has'||upper(left(key,1))||substr(key,2);b:=b||jsonb_build_object(flag,true,key||'Until',until_ms);
IF key='sailor' AND coalesce((b->>'fishing')::boolean,false) AND NOT coalesce((b->>'_tripSailor')::boolean,false) AND ts<(b->>'tripStartedAt')::numeric+(b->>'_tripDurationMs')::numeric THEN
b:=b||jsonb_build_object('tripStartedAt',round(ts-(ts-(b->>'tripStartedAt')::numeric)*0.6),'_tripDurationMs',round((b->>'_tripDurationMs')::numeric*0.6),'_tripSailor',true); END IF;
t:=jsonb_set(t,ARRAY['boats',idx::text],b); IF target=p_player THEN s:=t; END IF; r:=jsonb_build_object('untilMs',until_ms,'boat',b);
END IF;
inv:=inv||jsonb_build_object(key,qty-1);s:=s||jsonb_build_object('crew',inv);r:=r||jsonb_build_object('newQty',qty-1);
ELSIF p_action='renameBoat' THEN
SELECT value,(ordinality-1)::integer INTO b,idx FROM jsonb_array_elements(s->'boats') WITH ORDINALITY WHERE value->>'id'=p_payload->>'boatId'; IF b IS NULL THEN RAISE EXCEPTION 'Boat not found'; END IF;
key:=p_payload->>'name';IF length(key)<1 OR length(key)>40 OR key ~ '[<>]' THEN RAISE EXCEPTION 'Invalid name'; END IF;
s:=jsonb_set(s,ARRAY['boats',idx::text],b||jsonb_build_object('customName',key));r:=jsonb_build_object('ok',true);
ELSIF p_action='repairFriendBoat' THEN
SELECT value,(ordinality-1)::integer INTO b,idx FROM jsonb_array_elements(t->'boats') WITH ORDINALITY WHERE value->>'id'=p_payload->>'boatId';IF b IS NULL THEN RAISE EXCEPTION 'Boat not found';END IF;
key:=p_payload->>'itemKey';inv:=coalesce(s->'repairItems','{}');qty:=coalesce((inv->>key)::integer,0);d:=c->'toolbox'->key;
IF qty<1 OR d IS NULL THEN RAISE EXCEPTION 'Missing toolbox'; END IF;
hp:=public.game_ship_health(b,c);cap:=public.game_ship_capacity(b,c);IF hp>=cap THEN RAISE EXCEPTION 'Already full health';END IF;
hp:=least(cap,hp+(d->>'heal')::numeric);t:=jsonb_set(t,ARRAY['boats',idx::text],b||jsonb_build_object('_health',hp,'_healthTs',ts));s:=s||jsonb_build_object('repairItems',inv||jsonb_build_object(key,qty-1));r:=jsonb_build_object('newHealth',hp,'newQty',qty-1);
ELSIF p_action='applyAttack' THEN
IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats')) OR EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats') a WHERE NOT coalesce((a->>'fishing')::boolean,false)) THEN RAISE EXCEPTION 'Ships must be fishing'; END IF;
IF EXISTS(SELECT 1 FROM public.game_audit WHERE actor_id=p_actor AND action='applyAttack' AND created_at>now()-interval '3 seconds') THEN RAISE EXCEPTION 'Too fast'; END IF;
key:=p_payload->>'weaponKey';d:=c->'weapon'->key;inv:=coalesce(s->'weapons','{}');qty:=coalesce((inv->>key)::integer,0);IF d IS NULL OR qty<1 THEN RAISE EXCEPTION 'No weapon';END IF;
arr:='[]';FOR b IN SELECT value FROM jsonb_array_elements(t->'boats') LOOP
IF key IN ('bomb_atomic','missile_explosion') OR b->>'id'=p_payload->>'targetBoatId' THEN
hp:=public.game_ship_health(b,c);dmg:=least(hp,(d->>'damage')::numeric);total:=total+dmg;b:=b||jsonb_build_object('_health',hp-dmg,'_healthTs',ts);
IF hp-dmg<public.game_ship_capacity(b,c)*0.1 THEN b:=b||jsonb_build_object('fishing',false,'fishCount',0,'tripStartedAt',null); END IF;
END IF;arr:=arr||jsonb_build_array(b);END LOOP;
IF total<=0 THEN RAISE EXCEPTION 'No valid target'; END IF;
t:=t||jsonb_build_object('boats',arr);IF key IN ('bomb_atomic','missile_explosion') THEN t:=t||jsonb_build_object('_ownWarBgType',CASE WHEN key='bomb_atomic' THEN 'atomic' ELSE 'missile' END,'_ownWarBgExpiry',ts+259200000);END IF;
IF coalesce((d->>'hasMessage')::boolean,false) THEN SELECT display_name INTO a_name FROM public.profiles WHERE id=p_actor;t:=t||jsonb_build_object('_ownSignExpiry',ts+259200000,'_ownSignAttackerUid',p_actor,'_ownSignAttackerName',a_name,'_ownSignMessage','');END IF;
s:=s||jsonb_build_object('weapons',inv||jsonb_build_object(key,qty-1),'hasAttackedWithAtomic',coalesce((s->>'hasAttackedWithAtomic')::boolean,false) OR key='bomb_atomic','hasSentExplosionMsg',coalesce((s->>'hasSentExplosionMsg')::boolean,false) OR key='missile_explosion');r:=jsonb_build_object('weaponsLeft',qty-1,'totalDamage',total,'targetBoats',arr,'warBgType',t->'_ownWarBgType','warBgExpiry',t->'_ownWarBgExpiry');
ELSIF p_action='triggerAttackSign' THEN
IF t->>'_ownSignAttackerUid'<>p_actor::text OR coalesce((t->>'_ownSignExpiry')::numeric,0)<=ts THEN RAISE EXCEPTION 'No authorized message attack';END IF;
key:=coalesce(p_payload->>'message','');IF length(key)>200 THEN RAISE EXCEPTION 'Message too long';END IF;t:=t||jsonb_build_object('_ownSignMessage',key);r:=jsonb_build_object('ok',true);
ELSE
m:=coalesce(s->'monster','{}');
IF m='{}' OR (coalesce((m->>'defeated')::boolean,false) AND m->>'day'<>today) THEN qty:=coalesce((m->>'defeats')::integer,0);m:=jsonb_build_object('kind',CASE WHEN m->>'kind'='thunder' THEN 'dragon' ELSE 'thunder' END,'hp',280000+100000*qty,'maxHp',280000+100000*qty,'defeats',qty,'hits',0,'day',today,'defeated',false,'giftAvailable',false);END IF;
IF p_action='attackMonster' THEN
IF coalesce((m->>'defeated')::boolean,false) THEN RAISE EXCEPTION 'Monster already defeated';END IF;
IF EXISTS(SELECT 1 FROM public.game_audit WHERE actor_id=p_actor AND action='attackMonster' AND created_at>now()-interval '2 seconds') THEN RAISE EXCEPTION 'Too fast';END IF;
SELECT value,(ordinality-1)::integer INTO b,idx FROM jsonb_array_elements(s->'boats') WITH ORDINALITY WHERE value->>'id'=p_payload->>'boatId';IF b IS NULL THEN RAISE EXCEPTION 'Ship not on record';END IF;
hp:=public.game_ship_health(b,c);IF coalesce((b->>'fishing')::boolean,false) OR hp<public.game_ship_capacity(b,c)*0.1 THEN RAISE EXCEPTION 'Ship not ready';END IF;
key:=p_payload->>'weaponKey';d:=c->'weapon'->key;inv:=coalesce(s->'weapons','{}');qty:=coalesce((inv->>key)::integer,0);IF d IS NULL OR qty<1 THEN RAISE EXCEPTION 'No weapon';END IF;
dmg:=CASE WHEN key IN ('bomb_atomic','missile_explosion') THEN 210000 ELSE (d->>'damage')::numeric END;cap:=greatest(0,(m->>'hp')::numeric-dmg);defeated:=cap=0;thunder:=NOT defeated AND mod(coalesce((m->>'hits')::integer,0)+1,2)=0;
IF thunder THEN hp:=greatest(0,hp-10000);b:=b||jsonb_build_object('_health',hp,'_healthTs',ts);s:=jsonb_set(s,ARRAY['boats',idx::text],b);END IF;
m:=m||jsonb_build_object('hp',cap,'hits',coalesce((m->>'hits')::integer,0)+1,'defeated',defeated,'giftAvailable',defeated,'day',today,'defeats',coalesce((m->>'defeats')::integer,0)+CASE WHEN defeated THEN 1 ELSE 0 END);s:=s||jsonb_build_object('weapons',inv||jsonb_build_object(key,qty-1));r:=jsonb_build_object('weaponsLeft',qty-1,'monsterHp',cap,'monsterMaxHp',m->'maxHp','kind',m->'kind','defeated',defeated,'thunder',thunder,'shipHealth',hp,'shipHealthTs',ts);
ELSIF p_action='claimMonsterGift' THEN
IF NOT coalesce((m->>'giftAvailable')::boolean,false) OR m->>'day'<>today THEN RAISE EXCEPTION 'No gift';END IF;
inv:=coalesce(s->'weapons','{}');inv:=inv||jsonb_build_object('bomb_atomic',coalesce((inv->>'bomb_atomic')::integer,0)+1);s:=s||jsonb_build_object('weapons',inv);m:=m||jsonb_build_object('giftAvailable',false);r:=jsonb_build_object('gift',jsonb_build_array(jsonb_build_object('type','weapon','key','bomb_atomic','amount',1)));
ELSE r:=m||jsonb_build_object('serverNow',ts);END IF;
s:=s||jsonb_build_object('monster',m);
END IF;
UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_player;
IF target<>p_player THEN UPDATE public.player_games SET state=t,updated_at=now() WHERE user_id=target;END IF;
r:=r||jsonb_build_object('state',s);
IF p_action<>'getTribeMonster' THEN INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_player,p_action,p_request,p_payload,r);IF target<>p_player THEN INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,target,p_action,gen_random_uuid(),p_payload,jsonb_build_object('damage',total));END IF;END IF;
RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.game_transaction(uuid,uuid,text,jsonb,uuid),public.game_ship_health(jsonb,jsonb),public.game_ship_capacity(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.game_transaction(uuid,uuid,text,jsonb,uuid),public.game_ship_health(jsonb,jsonb),public.game_ship_capacity(jsonb,jsonb) TO service_role;