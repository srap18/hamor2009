DO $$
DECLARE definition text;
 needle1 text := 'inv:=inv||jsonb_build_object(key,qty-1); s:=s||jsonb_build_object(''bgInventory'',inv,''activeBg'',key,''activeBgExpiryMs'',floor(extract(epoch FROM now()+interval ''24 hours'')*1000));';
 needle2 text := 'r:=jsonb_build_object(''activeBg'',key,''newQty'',qty-1,''activeBgExpiryMs'',s->''activeBgExpiryMs'',''warCleared'',true);';
 needle3 text := 'ELSIF p_action=''resetBackground'' THEN';
BEGIN
 SELECT pg_get_functiondef('public.game_transaction_core(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO definition;
 IF position(needle1 IN definition)=0 OR position(needle2 IN definition)=0 OR position(needle3 IN definition)=0 THEN RAISE EXCEPTION 'Background branch not found'; END IF;
 definition:=replace(definition,needle1,'inv:=inv||jsonb_build_object(key,qty-1); IF key=''nightLake'' AND coalesce((s->>''_ownWarBgExpiry'')::numeric,0)>floor(extract(epoch FROM now())*1000) THEN s:=s||jsonb_build_object(''bgInventory'',inv); ELSE s:=(s||jsonb_build_object(''bgInventory'',inv,''activeBg'',key,''activeBgExpiryMs'',floor(extract(epoch FROM now()+interval ''24 hours'')*1000))) - ''_ownWarBgType'' - ''_ownWarBgExpiry''; END IF;');
 definition:=replace(definition,needle2,'r:=CASE WHEN key=''nightLake'' AND coalesce((s->>''_ownWarBgExpiry'')::numeric,0)>floor(extract(epoch FROM now())*1000) THEN jsonb_build_object(''activeBg'',s->''activeBg'',''newQty'',qty-1,''warKept'',true) ELSE jsonb_build_object(''activeBg'',key,''newQty'',qty-1,''activeBgExpiryMs'',s->''activeBgExpiryMs'',''warCleared'',true) END;');
 definition:=replace(definition,needle3,'ELSIF p_action=''repairWarBg'' THEN IF coalesce((s->>''_ownWarBgExpiry'')::numeric,0)<=floor(extract(epoch FROM now())*1000) THEN RAISE EXCEPTION ''No burnt background''; END IF; cost:=500000; IF (s->>''coins'')::numeric<cost THEN RAISE EXCEPTION ''Insufficient''; END IF; s:=(s||jsonb_build_object(''coins'',(s->>''coins'')::numeric-cost)) - ''_ownWarBgType'' - ''_ownWarBgExpiry''; r:=jsonb_build_object(''newCoins'',s->''coins'',''warCleared'',true); ELSIF p_action=''resetBackground'' THEN');
 EXECUTE definition;
END $$;