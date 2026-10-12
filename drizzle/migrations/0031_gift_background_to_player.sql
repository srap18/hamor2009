CREATE OR REPLACE FUNCTION public.gift_background(p_actor uuid, p_target uuid, p_bg text, p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a jsonb; t jsonb; ab boolean; tb boolean; qty integer; r jsonb; c jsonb;
BEGIN
 IF p_actor=p_target THEN RAISE EXCEPTION 'Invalid target'; END IF;
 IF EXISTS(SELECT 1 FROM game_audit WHERE actor_id=p_actor AND request_id=p_request) THEN RAISE EXCEPTION 'Duplicate request'; END IF;
 SELECT data INTO c FROM game_catalog WHERE id='original';
 IF p_bg='day' OR (c IS NOT NULL AND c->'bg'->p_bg IS NULL) THEN RAISE EXCEPTION 'Missing background'; END IF;
 PERFORM 1 FROM player_games WHERE user_id IN (p_actor,p_target) ORDER BY user_id FOR UPDATE;
 SELECT state,banned INTO a,ab FROM player_games WHERE user_id=p_actor;
 SELECT state,banned INTO t,tb FROM player_games WHERE user_id=p_target;
 IF a IS NULL OR t IS NULL THEN RAISE EXCEPTION 'Invalid target'; END IF;
 IF ab THEN RAISE EXCEPTION 'Account suspended'; END IF;
 qty:=coalesce((a->'bgInventory'->>p_bg)::integer,0);
 IF qty<1 THEN RAISE EXCEPTION 'do not own'; END IF;
 a:=a||jsonb_build_object('bgInventory',coalesce(a->'bgInventory','{}')||jsonb_build_object(p_bg,qty-1));
 t:=t||jsonb_build_object('bgInventory',coalesce(t->'bgInventory','{}')||jsonb_build_object(p_bg,coalesce((t->'bgInventory'->>p_bg)::integer,0)+1));
 r:=game_background_transition(t,jsonb_build_object('bgId',p_bg),p_request,floor(extract(epoch FROM clock_timestamp())*1000));
 UPDATE player_games SET state=a,updated_at=now() WHERE user_id=p_actor;
 UPDATE player_games SET state=r->'state',updated_at=now() WHERE user_id=p_target;
 INSERT INTO game_audit(actor_id,player_id,action,request_id,details,result) VALUES (p_actor,p_target,'giftBackgroundToFriend',p_request,jsonb_build_object('bgId',p_bg),jsonb_build_object('activeBgExpiryMs',r->'activeBgExpiryMs','warKept',r->'warKept'));
 RETURN jsonb_build_object('newQty',qty-1,'activeBgExpiryMs',r->'activeBgExpiryMs','warKept',r->'warKept','warCleared',r->'warCleared','state',a);
END $$;
REVOKE EXECUTE ON FUNCTION public.gift_background(uuid,uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gift_background(uuid,uuid,text,uuid) TO service_role;