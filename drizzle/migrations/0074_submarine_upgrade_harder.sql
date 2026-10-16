CREATE OR REPLACE FUNCTION public.game_transaction_core(p_actor uuid, p_player uuid, p_action text, p_payload jsonb, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s jsonb; c jsonb; r jsonb := '{}'; d jsonb; b jsonb; arr jsonb; itm jsonb; inv jsonb; bucket text; key text; cur text; qty integer; cost numeric; available numeric; idx integer; caught integer; elapsed numeric; today text := to_char(now() AT TIME ZONE 'Asia/Riyadh','YYYY-MM-DD'); day integer; is_admin boolean; ban boolean;
BEGIN
 is_admin := public.has_role(p_actor,'admin');
 IF p_actor<>p_player AND NOT is_admin THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF p_action LIKE 'admin:%' AND NOT is_admin THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT data INTO c FROM public.game_catalog WHERE id='original'; IF c IS NULL THEN RAISE EXCEPTION 'Game not configured'; END IF;
 INSERT INTO public.player_games(user_id,state) VALUES(p_player,c->'initial') ON CONFLICT DO NOTHING;
 SELECT state,banned INTO s,ban FROM public.player_games WHERE user_id=p_player FOR UPDATE;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN RETURN r; END IF; r := '{}';
 IF p_action<>'load' AND (SELECT count(*) FROM public.game_audit WHERE actor_id=p_actor AND created_at>now()-interval '1 minute')>=60 THEN RAISE EXCEPTION 'Too many requests'; END IF; IF ban AND p_action NOT LIKE 'admin:%' THEN RAISE EXCEPTION 'Account suspended'; END IF;
 IF p_action='load' THEN
 SELECT display_name INTO key FROM public.profiles WHERE id=p_player;
 s := s || jsonb_build_object('username',key);
 FOR key,itm IN SELECT * FROM jsonb_each(c->'fishPrices') LOOP s := s || jsonb_build_object(key,coalesce(s->key,'0'::jsonb),key||'Price',itm); END LOOP;
 RETURN jsonb_build_object('state',s,'admin',is_admin);
 ELSIF p_action IN ('claimTaskReward','saveTaskTier') THEN
 IF p_action='saveTaskTier' THEN
 day:=(p_payload->>'tier')::integer;
 IF day<1 OR day>5 OR EXISTS(SELECT 1 FROM jsonb_each(public.game_task_definitions()) x WHERE (x.value->>0)::integer<day AND NOT coalesce((s->'claimedTasks'->>x.key)::boolean,false)) THEN RAISE EXCEPTION 'Task tier locked'; END IF;
 s:=s||jsonb_build_object('taskTier',day);r:=jsonb_build_object('ok',true);
 ELSE
 key:=p_payload->>'taskId';d:=public.game_task_definitions()->key;
 IF d IS NULL THEN RAISE EXCEPTION 'Invalid task'; END IF;
 IF coalesce((s->'claimedTasks'->>key)::boolean,false) THEN RAISE EXCEPTION 'already claimed'; END IF;
 IF NOT public.game_task_completed(key,public.game_task_facts(p_player,s),c) THEN RAISE EXCEPTION 'Task not completed'; END IF;
 IF key<>'allTasksGrand' AND EXISTS(SELECT 1 FROM jsonb_each(public.game_task_definitions()) x WHERE (x.value->>0)::integer<(d->>0)::integer AND NOT coalesce((s->'claimedTasks'->>x.key)::boolean,false)) THEN RAISE EXCEPTION 'Task tier locked'; END IF;
 bucket:=d->>1;cur:=d->>2;qty:=(d->>3)::integer;
 IF bucket IN ('coins','balance') THEN s:=s||jsonb_build_object(bucket,coalesce((s->>bucket)::numeric,0)+qty);
 ELSIF bucket='crewPack' THEN inv:=coalesce(s->'crew','{}');FOREACH cur IN ARRAY ARRAY['sailor','murshid','lucky'] LOOP inv:=inv||jsonb_build_object(cur,coalesce((inv->>cur)::integer,0)+qty); END LOOP;s:=s||jsonb_build_object('crew',inv);
 ELSE inv:=coalesce(s->bucket,'{}');s:=s||jsonb_build_object(bucket,inv||jsonb_build_object(cur,coalesce((inv->>cur)::integer,0)+qty));END IF;
 s:=s||jsonb_build_object('claimedTasks',coalesce(s->'claimedTasks','{}')||jsonb_build_object(key,true));r:=jsonb_build_object('newCoins',s->'coins','taskId',key);
 END IF;
 ELSIF p_action IN ('purchaseItem','spendCoins') THEN
 bucket := CASE p_payload->>'itemType' WHEN 'crew' THEN 'crew' WHEN 'weapon' THEN 'weapons' WHEN 'toolbox' THEN 'repairItems' WHEN 'bg' THEN 'bgInventory' ELSE NULL END;
 key:=p_payload->>'itemKey'; qty:=coalesce((p_payload->>'qty')::integer,1); d:=c->(p_payload->>'itemType')->key;
 IF bucket IS NULL OR d IS NULL OR qty<1 OR qty>1000 THEN RAISE EXCEPTION 'Invalid item'; END IF;
 cur:=CASE WHEN p_action='purchaseItem' THEN 'balance' ELSE 'coins' END;
 IF cur='coins' AND coalesce((d->>'balanceOnly')::boolean,false) THEN RAISE EXCEPTION 'Invalid currency'; END IF;
 IF cur='balance' AND p_payload->>'itemType'='crew' THEN cost:=CASE qty WHEN 1 THEN (d->>'balancePrice1')::numeric WHEN 3 THEN (d->>'balancePrice3')::numeric ELSE NULL END;
 ELSIF p_payload->>'itemType'='weapon' AND key IN ('bomb_atomic','missile_explosion') THEN IF cur<>'balance' THEN RAISE EXCEPTION 'Invalid currency'; END IF; cost:=CASE qty WHEN 1 THEN 6 WHEN 5 THEN 25 WHEN 10 THEN 48 WHEN 20 THEN 90 ELSE NULL END; IF cost IS NULL THEN RAISE EXCEPTION 'Invalid package'; END IF; ELSE cost:= (d->>CASE WHEN cur='coins' THEN 'price' ELSE 'balancePrice' END)::numeric*qty; END IF;
available:=coalesce((s->>cur)::numeric,0);
IF cost IS NULL OR cost<=0 OR available<cost THEN RAISE EXCEPTION 'Insufficient'; END IF;
 inv:=coalesce(s->bucket,'{}'); inv:=inv||jsonb_build_object(key,coalesce((inv->>key)::integer,0)+qty);
s:=s||jsonb_build_object(cur,available-cost,bucket,inv); r:=jsonb_build_object('qty',qty,CASE WHEN cur='coins' THEN 'newCoins' ELSE 'newBalance' END,available-cost);
ELSIF p_action='buyBoat' THEN
key:=p_payload->>'boatType'; d:=c->'boats'->key;
cur:=CASE WHEN p_payload->>'currency'='balance' THEN 'balance' ELSE 'coins' END;
cost:=CASE WHEN cur='balance' THEN (c->'shipBalance'->>key)::numeric ELSE (d->>'cost')::numeric END;
available:=coalesce((s->>cur)::numeric,0);
IF d IS NULL OR cost IS NULL OR cost<=0 OR available<cost THEN RAISE EXCEPTION 'Insufficient'; END IF;
IF jsonb_array_length(s->'boats')>=3 OR (SELECT count(*) FROM jsonb_array_elements(s->'boats') t WHERE t->>'type'=key)>=(d->>'max')::integer THEN RAISE EXCEPTION 'fleet full'; END IF;
b:=jsonb_build_object('id',nextval('public.game_boat_ids'),'type',key,'fishing',false,'fishCount',0,'upgradeLevel',1);
 s:=s||jsonb_build_object(cur,available-cost,'boats',(s->'boats')||jsonb_build_array(b));
r:=jsonb_build_object('boat',b,CASE WHEN cur='coins' THEN 'newCoins' ELSE 'newBalance' END,available-cost);
ELSIF p_action IN ('startTrip','finishTrip','finishTribeShipTrip','sellBoat','useCrew','repairBoat','upgradeBoat') THEN
SELECT value,(ordinality-1)::integer INTO b,idx FROM jsonb_array_elements(s->'boats') WITH ORDINALITY WHERE value->>'id'=p_payload->>'boatId';
IF b IS NULL THEN RAISE EXCEPTION 'Boat not found'; END IF; d:=c->'boats'->(b->>'type');
IF p_action='startTrip' THEN
IF coalesce((b->>'fishing')::boolean,false) THEN RAISE EXCEPTION 'Trip already active'; END IF;
IF public.game_ship_health(b,c)<public.game_ship_capacity(b,c)*0.1 THEN RAISE EXCEPTION 'Low ship health'; END IF; key:=coalesce(d->'fishTypes'->>floor(random()*jsonb_array_length(d->'fishTypes'))::integer,'sardines');
cost:=(d->>'fishingTimeMs')::numeric; IF b->>'type'='submarine' THEN d:=d||jsonb_build_object('capacity',CASE coalesce((b->>'upgradeLevel')::integer,1) WHEN 2 THEN 43000 WHEN 3 THEN 48000 WHEN 4 THEN 55000 WHEN 5 THEN 60000 WHEN 6 THEN 70000 ELSE 35000 END); END IF;
IF coalesce((b->>'sailorUntil')::numeric,0)>extract(epoch FROM now())*1000 THEN cost:=cost*0.6; END IF;
 b:=b||jsonb_build_object('fishing',true,'fishCount',0,'tripStartedAt',floor(extract(epoch FROM now())*1000),'_tripDurationMs',cost,'_tripEffectiveCap',floor(public.game_ship_health(b,c)),'_tripFishType',key,'_tripSailor',coalesce((b->>'sailorUntil')::numeric,0)>extract(epoch FROM now())*1000);
r:=jsonb_build_object('ok',true,'serverNow',floor(extract(epoch FROM now())*1000),'startedAt',b->'tripStartedAt','durationMs',cost,'effectiveCap',b->'_tripEffectiveCap','fishType',key);
ELSIF p_action IN ('finishTrip','finishTribeShipTrip') THEN
IF NOT coalesce((b->>'fishing')::boolean,false) THEN RAISE EXCEPTION 'No active trip'; END IF;
elapsed:=greatest(0,extract(epoch FROM now())*1000-(b->>'tripStartedAt')::numeric);
-- Royal ships: full trip has a 60% keyed per-trip gem chance, credited once per trip and always in addition to fish.
bucket:=CASE b->>'type' WHEN 'fireship' THEN 'topaz' WHEN 'hurricane' THEN 'emerald' WHEN 'lightning' THEN 'ruby' END;
ban:=false; qty:=0;
IF bucket IS NOT NULL AND nullif(b->>'rentUntil','') IS NULL /*_noGemRental*/ AND elapsed>=(b->>'_tripDurationMs')::numeric AND coalesce(b->>'_gemTrip','')<>(b->>'tripStartedAt') THEN
 day:=('x'||substr(md5(p_player::text||':'||(b->>'id')||':'||(b->>'tripStartedAt')||':hamour-gem-v1'),1,7))::bit(28)::integer;
 ban:=mod(day,100)<60;
 b:=b||jsonb_build_object('_gemTrip',b->>'tripStartedAt');
END IF;
IF ban THEN
 qty:=CASE WHEN bucket='ruby' THEN 2*least(greatest(coalesce((b->>'upgradeLevel')::integer,1),1),6) ELSE 14+mod(day/100,9) END;
 inv:=coalesce(s->'gems','{}'); inv:=inv||jsonb_build_object(bucket,coalesce((inv->>bucket)::integer,0)+qty);
 s:=s||jsonb_build_object('gems',inv);
END IF;
IF p_action='finishTribeShipTrip' THEN
 r:=CASE WHEN ban THEN jsonb_build_object('gotGems',true,'gemKey',bucket,'amount',qty,'newGemAmount',inv->bucket) ELSE jsonb_build_object('gotGems',false) END;
 ELSE
caught:=floor(least(1,elapsed/(b->>'_tripDurationMs')::numeric)*(b->>'_tripEffectiveCap')::integer);
IF caught<(b->>'_tripEffectiveCap')::numeric*0.1 THEN caught:=0; END IF;
key:=b->>'_tripFishType'; qty:=caught;
IF coalesce((b->>'luckyUntil')::numeric,0)>extract(epoch FROM now())*1000 THEN qty:=caught*2; END IF;
available:=coalesce((s->>key)::numeric,0)+qty;
s:=s||jsonb_build_object(key,available,'discovered',CASE WHEN caught=0 OR coalesce(s->'discovered','[]') ? key THEN s->'discovered' ELSE coalesce(s->'discovered','[]')||to_jsonb(key) END);
b:=b||jsonb_build_object('fishing',false,'fishCount',0,'tripStartedAt',null);
r:=jsonb_build_object('caught',qty,'baseCaught',caught,'luckyApplied',qty>caught,'fishType',key,'newQty',available,'freshness',100);
IF ban THEN r:=r||jsonb_build_object('gotGems',true,'gemKey',bucket,'amount',2*least(greatest(coalesce((b->>'upgradeLevel')::integer,1),1),6)*(CASE WHEN bucket='ruby' THEN 1 ELSE 0 END)+(CASE WHEN bucket='ruby' THEN 0 ELSE 14+mod(day/100,9) END),'newGemAmount',s->'gems'->bucket); END IF;
 END IF;
ELSIF p_action='sellBoat' THEN
IF coalesce((b->>'fishing')::boolean,false) THEN RAISE EXCEPTION 'Ship is fishing'; END IF;
cost:=floor((d->>'cost')::numeric/2); s:=s||jsonb_build_object('coins',(s->>'coins')::numeric+cost,'boats',(s->'boats')-idx); r:=jsonb_build_object('newCoins',s->'coins');
ELSIF p_action='useCrew' THEN
key:=p_payload->>'key'; IF key NOT IN ('murshid','sailor','lucky','police','thief') OR coalesce((s->'crew'->>key)::integer,0)<1 THEN RAISE EXCEPTION 'Missing crew'; END IF;
IF coalesce((b->>(key||'Until'))::numeric,0)>extract(epoch FROM now())*1000 THEN RAISE EXCEPTION 'Already active'; END IF;
inv:=s->'crew'; inv:=inv||jsonb_build_object(key,(inv->>key)::integer-1); s:=s||jsonb_build_object('crew',inv);
b:=b||jsonb_build_object('has'||upper(left(key,1))||substr(key,2),true,key||'Until',floor(extract(epoch FROM now()+interval '24 hours')*1000)); r:=jsonb_build_object('newQty',inv->key,'untilMs',b->(key||'Until'));
ELSIF p_action='upgradeBoat' THEN
 IF b->>'type'<>'submarine' OR coalesce((b->>'upgradeLevel')::integer,1)>=6 OR coalesce((b->>'fishing')::boolean,false) THEN RAISE EXCEPTION 'Cannot upgrade'; END IF;
cost:=8000000; IF (s->>'coins')::numeric<cost THEN RAISE EXCEPTION 'Insufficient'; END IF;
ban:=random()<CASE coalesce((b->>'upgradeLevel')::integer,1) WHEN 1 THEN 0.7 WHEN 2 THEN 0.55 WHEN 3 THEN 0.42 WHEN 4 THEN 0.3 ELSE 0.2 END; qty:=greatest(1,(b->>'upgradeLevel')::integer+CASE WHEN ban THEN 1 ELSE -1 END);
b:=b||jsonb_build_object('upgradeLevel',qty);s:=s||jsonb_build_object('coins',(s->>'coins')::numeric-cost);r:=jsonb_build_object('newLevel',qty,'upgradeSuccess',ban,'newCoins',s->'coins');
ELSE
key:=p_payload->>'itemKey'; inv:=coalesce(s->'repairItems','{}');qty:=coalesce((inv->>key)::integer,0);
IF qty<1 OR c->'toolbox'->key IS NULL THEN RAISE EXCEPTION 'Missing toolbox'; END IF;
available:=public.game_ship_health(b,c); IF available>=public.game_ship_capacity(b,c) THEN RAISE EXCEPTION 'Ship health full'; END IF;
cost:=CASE key WHEN 'toolbox_small' THEN 500 WHEN 'toolbox_medium' THEN 2000 WHEN 'toolbox_large' THEN 10000 ELSE 70000 END;
available:=least(public.game_ship_capacity(b,c),available+cost);inv:=inv||jsonb_build_object(key,qty-1);s:=s||jsonb_build_object('repairItems',inv);b:=b||jsonb_build_object('_health',available,'_healthTs',floor(extract(epoch FROM now())*1000));r:=jsonb_build_object('newHealth',available);
 END IF;
IF p_action<>'sellBoat' THEN s:=jsonb_set(s,ARRAY['boats',idx::text],b); END IF;
ELSIF p_action='upgradeMarketLevel' THEN
qty:=coalesce((s->>'marketLevel')::integer,1);cost:=CASE qty WHEN 1 THEN 10000 WHEN 2 THEN 250000 WHEN 3 THEN 2500000 WHEN 4 THEN 40000000 ELSE NULL END;
IF cost IS NULL OR (s->>'coins')::numeric<cost THEN RAISE EXCEPTION 'Insufficient'; END IF;
s:=s||jsonb_build_object('marketLevel',qty+1,'coins',(s->>'coins')::numeric-cost);r:=jsonb_build_object('newLevel',qty+1,'newCoins',s->'coins');
ELSIF p_action='sellFish' THEN
arr:='[]'; cost:=0;
IF jsonb_typeof(p_payload->'items')<>'array' OR jsonb_array_length(p_payload->'items')>60 THEN RAISE EXCEPTION 'Invalid fish'; END IF;
FOR itm IN SELECT * FROM jsonb_array_elements(p_payload->'items') LOOP
 key:=itm->>'key'; qty:=(itm->>'qty')::integer;
IF c->'fishPrices'->key IS NULL OR qty<1 OR qty>coalesce((s->>key)::integer,0) THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
elapsed:=public.game_fish_freshness(s,key,floor(extract(epoch FROM clock_timestamp())*1000)); available:=floor(qty*(c->'fishPrices'->>key)::numeric*elapsed/100); cost:=cost+available;
s:=s||jsonb_build_object(key,(s->>key)::integer-qty);
arr:=arr||jsonb_build_array(jsonb_build_object('key',key,'qty',qty,'newQty',s->key,'earned',available,'price',c->'fishPrices'->key,'freshness',elapsed,'pricePct',100)); END LOOP;
s:=s||jsonb_build_object('coins',(s->>'coins')::numeric+cost,'totalFishSold',coalesce((s->>'totalFishSold')::numeric,0)+cost,'totalEarned',coalesce((s->>'totalEarned')::numeric,0)+cost,'hasGreatSale',coalesce((s->>'hasGreatSale')::boolean,false) OR (SELECT coalesce(sum((e->>'qty')::numeric*(e->>'pricePct')::numeric)/nullif(sum((e->>'qty')::numeric),0)>=66 AND sum((e->>'qty')::numeric*(e->>'freshness')::numeric)/nullif(sum((e->>'qty')::numeric),0)>=66,false) FROM jsonb_array_elements(arr) e),'hasBigSale50k',coalesce((s->>'hasBigSale50k')::boolean,false) OR cost>=50000); r:=jsonb_build_object('breakdown',arr,'totalEarned',cost);
ELSIF p_action='useBackground' THEN
key:=p_payload->>'bgId'; IF c->'bg'->key IS NULL THEN RAISE EXCEPTION 'Missing background'; END IF;
r:=public.game_background_transition(s,p_payload,p_request,floor(extract(epoch FROM now())*1000)); s:=r->'state'; r:=r-'state';
ELSIF p_action='repairWarBg' THEN IF coalesce((s->>'_ownWarBgExpiry')::numeric,0)<=floor(extract(epoch FROM now())*1000) THEN RAISE EXCEPTION 'No burnt background'; END IF; cost:=500000; IF (s->>'coins')::numeric<cost THEN RAISE EXCEPTION 'Insufficient'; END IF; s:=(s||jsonb_build_object('coins',(s->>'coins')::numeric-cost)) - '_ownWarBgType' - '_ownWarBgExpiry'; r:=jsonb_build_object('newCoins',s->'coins','warCleared',true); ELSIF p_action='resetBackground' THEN s:=s||jsonb_build_object('activeBg','day');r:=jsonb_build_object('activeBg','day');
 ELSIF p_action='claimDailyReward' THEN
IF s->'dailyLogin'->>'lastDate'=today THEN RAISE EXCEPTION 'already claimed'; END IF;
day:=mod(coalesce((s->'dailyLogin'->>'count')::integer,0),30)+1;
FOR itm IN SELECT * FROM jsonb_array_elements(coalesce(c->'rewards'->day::text,'[]')) LOOP
IF itm->>'type'='balance' THEN s:=s||jsonb_build_object('balance',(s->>'balance')::numeric+(itm->>'amount')::numeric);
ELSE bucket:=CASE itm->>'type' WHEN 'crew' THEN 'crew' WHEN 'weapon' THEN 'weapons' ELSE 'repairItems' END;inv:=coalesce(s->bucket,'{}');key:=itm->>'key'; inv:=inv||jsonb_build_object(key,coalesce((inv->>key)::integer,0)+(itm->>'amount')::integer);s:=s||jsonb_build_object(bucket,inv); END IF; END LOOP;
qty:=coalesce((s->'dailyLogin'->>'cycle')::integer,1)+CASE WHEN day=1 AND s->'dailyLogin'->>'count'='30' THEN 1 ELSE 0 END;
s:=s||jsonb_build_object('dailyLogin',jsonb_build_object('count',day,'lastDate',today,'cycle',qty));r:=jsonb_build_object('day',day,'lastDate',today,'cycle',qty,'newBalance',s->'balance');
ELSIF p_action='admin:balance' THEN
cur:=p_payload->>'currency'; available:=(p_payload->>'amount')::numeric;
 IF cur NOT IN ('coins','balance') OR available<0 OR available>1000000000 OR length(coalesce(p_payload->>'reason',''))<3 THEN RAISE EXCEPTION 'Invalid adjustment'; END IF;
s:=s||jsonb_build_object(cur,available);r:=jsonb_build_object('ok',true);
ELSIF p_action='admin:ban' THEN
UPDATE public.player_games SET banned=(p_payload->>'banned')::boolean WHERE user_id=p_player;r:=jsonb_build_object('ok',true);
ELSIF p_action='admin:inventory' THEN
bucket:=CASE p_payload->>'itemType' WHEN 'crew' THEN 'crew' WHEN 'weapon' THEN 'weapons' WHEN 'toolbox' THEN 'repairItems' WHEN 'bg' THEN 'bgInventory' ELSE NULL END;key:=p_payload->>'itemKey';qty:=(p_payload->>'qty')::integer;
IF bucket IS NULL OR c->(p_payload->>'itemType')->key IS NULL OR qty<0 OR qty>100000 OR length(coalesce(p_payload->>'reason',''))<3 THEN RAISE EXCEPTION 'Invalid inventory'; END IF;
s:=s||jsonb_build_object(bucket,coalesce(s->bucket,'{}')||jsonb_build_object(key,qty));r:=jsonb_build_object('ok',true);
ELSE RAISE EXCEPTION 'This feature is not enabled online'; END IF;
UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_player;
 r:=r||jsonb_build_object('state',s);
INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_player,p_action,p_request,p_payload,r);
RETURN r;
END $function$