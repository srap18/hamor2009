CREATE OR REPLACE FUNCTION public.game_task_definitions() RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT '{"buyShip":[1,"crew","sailor",1],"catch2types":[1,"crew","murshid",1],"greatSale":[1,"repairItems","toolbox_small",1],"upgradeMarket":[1,"coins","",2000],"stealFish":[2,"coins","",8000],"buySailboat":[2,"bgInventory","roman",1],"getShrimp":[2,"weapons","rocket_small",1],"topUpBalance":[2,"weapons","bomb_atomic",1],"sell20k":[2,"crew","lucky",1],"upgradeMarket3":[2,"coins","",50000],"buyAmbush":[3,"crew","murshid",2],"getSpiderCrab":[3,"balance","",5],"sell50kOnce":[3,"bgInventory","snowLake",1],"changeBg":[3,"weapons","rocket_medium",2],"upgradeMarket4":[3,"coins","",1000000],"createOrJoinTribe":[4,"crew","lucky",2],"getShark":[4,"weapons","rocket_large",2],"collect15types":[4,"repairItems","toolbox_advanced",1],"attackWithRocket":[4,"repairItems","toolbox_large",1],"upgradeMarket5":[4,"weapons","bomb_atomic",1],"buyWarship":[5,"crew","lucky",2],"collect30types":[5,"weapons","missile_explosion",1],"submarineMax":[5,"weapons","bomb_atomic",2],"collectAllTypes":[5,"weapons","missile_explosion",5],"upgradeWarship":[5,"coins","",50000000],"atomicAttack":[5,"bgInventory","roman",1],"sendExplosionMsg":[5,"balance","",3],"sell100m":[5,"crewPack","",3],"allTasksGrand":[5,"weapons","bomb_atomic",30]}'::jsonb $$;
CREATE OR REPLACE FUNCTION public.game_task_completed(k text,s jsonb,c jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$ DECLARE species integer; discovered jsonb:=coalesce(s->'discovered','[]'); BEGIN SELECT count(*) INTO species FROM jsonb_object_keys(c->'fishPrices') f WHERE discovered ? f OR coalesce((s->>f)::numeric,0)>0;
RETURN coalesce(CASE k
WHEN 'buyShip' THEN jsonb_array_length(s->'boats')>=2
WHEN 'catch2types' THEN species>=2
WHEN 'greatSale' THEN (s->>'hasGreatSale')::boolean
WHEN 'upgradeMarket' THEN (s->>'marketLevel')::integer>1
WHEN 'stealFish' THEN (s->>'successfulSteals')::integer>=1
WHEN 'buySailboat' THEN EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats') b WHERE b->>'type'='sailboat')
WHEN 'getShrimp' THEN discovered ? 'shrimp' OR coalesce((s->>'shrimp')::numeric,0)>0
WHEN 'topUpBalance' THEN (s->>'hasToppedUp')::boolean
WHEN 'sell20k' THEN (s->>'totalFishSold')::numeric>=20000
WHEN 'upgradeMarket3' THEN (s->>'marketLevel')::integer>=3
WHEN 'buyAmbush' THEN EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats') b WHERE b->>'type'='ambush')
WHEN 'getSpiderCrab' THEN discovered ? 'japaneseSpiderCrab' OR coalesce((s->>'japaneseSpiderCrab')::numeric,0)>0
WHEN 'sell50kOnce' THEN (s->>'hasBigSale50k')::boolean
WHEN 'changeBg' THEN coalesce(s->>'activeBg','day')<>'day'
WHEN 'upgradeMarket4' THEN (s->>'marketLevel')::integer>=4
WHEN 'createOrJoinTribe' THEN nullif(s->>'tribeId','') IS NOT NULL
WHEN 'getShark' THEN discovered ? 'shark' OR coalesce((s->>'shark')::numeric,0)>0
WHEN 'collect15types' THEN species>=15
WHEN 'attackWithRocket' THEN (s->>'hasAttackedWithRocket')::boolean
WHEN 'upgradeMarket5' THEN (s->>'marketLevel')::integer>=5
WHEN 'buyWarship' THEN EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats') b WHERE b->>'type' IN ('hurricane','fireship','lightning'))
WHEN 'collect30types' THEN species>=30
WHEN 'submarineMax' THEN EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats') b WHERE b->>'type'='submarine' AND (b->>'upgradeLevel')::integer>=6)
WHEN 'collectAllTypes' THEN species>=49
WHEN 'upgradeWarship' THEN EXISTS(SELECT 1 FROM jsonb_array_elements(s->'boats') b WHERE b->>'type' IN ('hurricane','fireship','lightning') AND (b->>'upgradeLevel')::integer>=2)
WHEN 'atomicAttack' THEN (s->>'hasAttackedWithAtomic')::boolean
WHEN 'sendExplosionMsg' THEN (s->>'hasSentExplosionMsg')::boolean
WHEN 'sell100m' THEN (s->>'totalFishSold')::numeric>=100000000
WHEN 'allTasksGrand' THEN NOT EXISTS(SELECT 1 FROM jsonb_object_keys(public.game_task_definitions()) id WHERE id<>'allTasksGrand' AND NOT coalesce((s->'claimedTasks'->>id)::boolean,false))
ELSE false END,false); END $$;
REVOKE ALL ON FUNCTION public.game_task_definitions(),public.game_task_completed(text,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.game_task_definitions(),public.game_task_completed(text,jsonb,jsonb) TO service_role;
DO $$ DECLARE def text; old text; replacement text; BEGIN
SELECT pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO def;
old:='ELSIF p_action IN (''purchaseItem'',''spendCoins'') THEN';
replacement:='ELSIF p_action IN (''claimTaskReward'',''saveTaskTier'') THEN
 IF p_action=''saveTaskTier'' THEN
 day:=(p_payload->>''tier'')::integer;
 IF day<1 OR day>5 OR EXISTS(SELECT 1 FROM jsonb_each(public.game_task_definitions()) x WHERE (x.value->>0)::integer<day AND NOT coalesce((s->''claimedTasks''->>x.key)::boolean,false)) THEN RAISE EXCEPTION ''Task tier locked''; END IF;
 s:=s||jsonb_build_object(''taskTier'',day);r:=jsonb_build_object(''ok'',true);
 ELSE
 key:=p_payload->>''taskId'';d:=public.game_task_definitions()->key;
 IF d IS NULL THEN RAISE EXCEPTION ''Invalid task''; END IF;
 IF coalesce((s->''claimedTasks''->>key)::boolean,false) THEN RAISE EXCEPTION ''already claimed''; END IF;
 IF NOT public.game_task_completed(key,s,c) THEN RAISE EXCEPTION ''Task not completed''; END IF;
 IF key<>''allTasksGrand'' AND EXISTS(SELECT 1 FROM jsonb_each(public.game_task_definitions()) x WHERE (x.value->>0)::integer<(d->>0)::integer AND NOT coalesce((s->''claimedTasks''->>x.key)::boolean,false)) THEN RAISE EXCEPTION ''Task tier locked''; END IF;
 bucket:=d->>1;cur:=d->>2;qty:=(d->>3)::integer;
 IF bucket IN (''coins'',''balance'') THEN s:=s||jsonb_build_object(bucket,coalesce((s->>bucket)::numeric,0)+qty);
 ELSIF bucket=''crewPack'' THEN inv:=coalesce(s->''crew'',''{}'');FOREACH cur IN ARRAY ARRAY[''sailor'',''murshid'',''lucky''] LOOP inv:=inv||jsonb_build_object(cur,coalesce((inv->>cur)::integer,0)+qty); END LOOP;s:=s||jsonb_build_object(''crew'',inv);
 ELSE inv:=coalesce(s->bucket,''{}'');s:=s||jsonb_build_object(bucket,inv||jsonb_build_object(cur,coalesce((inv->>cur)::integer,0)+qty));END IF;
 s:=s||jsonb_build_object(''claimedTasks'',coalesce(s->''claimedTasks'',''{}'')||jsonb_build_object(key,true));r:=jsonb_build_object(''newCoins'',s->''coins'',''taskId'',key);
 END IF;
 ELSIF p_action IN (''purchaseItem'',''spendCoins'') THEN';
IF strpos(def,old)=0 THEN RAISE EXCEPTION 'Missing task insertion anchor';END IF;def:=replace(def,old,replacement);
def:=replace(def,'s:=s||jsonb_build_object(''coins'',(s->>''coins'')::numeric+cost); r:=jsonb_build_object(''breakdown'',arr,''totalEarned'',cost);','s:=s||jsonb_build_object(''coins'',(s->>''coins'')::numeric+cost,''totalFishSold'',coalesce((s->>''totalFishSold'')::numeric,0)+cost,''totalEarned'',coalesce((s->>''totalEarned'')::numeric,0)+cost,''hasGreatSale'',coalesce((s->>''hasGreatSale'')::boolean,false) OR cost>0,''hasBigSale50k'',coalesce((s->>''hasBigSale50k'')::boolean,false) OR cost>=50000); r:=jsonb_build_object(''breakdown'',arr,''totalEarned'',cost);');
def:=replace(def,'CASE WHEN coalesce(s->''discovered'',''[]'') ? key THEN','CASE WHEN caught=0 OR coalesce(s->''discovered'',''[]'') ? key THEN');
EXECUTE def;
SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO def;
def:=replace(def,'''hasAttackedWithAtomic'',coalesce','''hasAttackedWithRocket'',coalesce((s->>''hasAttackedWithRocket'')::boolean,false) OR key IN (''rocket_small'',''rocket_medium'',''rocket_large''),''hasAttackedWithAtomic'',coalesce');EXECUTE def;
END $$;