INSERT INTO public.game_catalog(id,data) VALUES ('rentals','{"ships":[{"type":"iceBoat","gold":200000,"balance":4,"enabled":true}]}'::jsonb) ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.rental_ship(p_actor uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s jsonb; c jsonb; cfg jsonb; o jsonb; b jsonb; r jsonb; ban boolean; cur text; cost numeric; available numeric;
  now_ms numeric := floor(extract(epoch FROM now())*1000); kept jsonb := '[]'; returned jsonb := '[]'; rep jsonb;
BEGIN
  SELECT data INTO c FROM public.game_catalog WHERE id='original';
  SELECT data INTO cfg FROM public.game_catalog WHERE id='rentals';
  SELECT state,banned INTO s,ban FROM public.player_games WHERE user_id=p_actor FOR UPDATE;
  IF s IS NULL THEN RAISE EXCEPTION 'Player not found'; END IF;
  SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
  IF FOUND THEN RETURN r; END IF;
  IF ban THEN RAISE EXCEPTION 'Account suspended'; END IF;
  IF p_action='rent' THEN
    SELECT x INTO o FROM jsonb_array_elements(coalesce(cfg->'ships','[]')) x WHERE x->>'type'=p_payload->>'shipType' AND coalesce((x->>'enabled')::boolean,true);
    IF o IS NULL OR c->'boats'->(o->>'type') IS NULL THEN RAISE EXCEPTION 'Rental unavailable'; END IF;
    cur := CASE WHEN p_payload->>'currency'='balance' THEN 'balance' ELSE 'coins' END;
    cost := (o->>(CASE WHEN cur='balance' THEN 'balance' ELSE 'gold' END))::numeric;
    IF cost IS NULL OR cost<=0 THEN RAISE EXCEPTION 'Rental unavailable'; END IF;
    available := coalesce((s->>cur)::numeric,0);
    IF available<cost THEN RAISE EXCEPTION 'Insufficient'; END IF;
    IF jsonb_array_length(coalesce(s->'boats','[]'))>=3 THEN RAISE EXCEPTION 'fleet full'; END IF;
    b := jsonb_build_object('id',nextval('public.game_boat_ids'),'type',o->>'type','fishing',false,'fishCount',0,'upgradeLevel',1,'rentUntil',now_ms+86400000);
    s := s||jsonb_build_object(cur,available-cost,'boats',coalesce(s->'boats','[]')||jsonb_build_array(b));
    r := jsonb_build_object('boat',b,'rentUntil',b->'rentUntil','returned','[]'::jsonb,CASE WHEN cur='coins' THEN 'newCoins' ELSE 'newBalance' END,available-cost);
  ELSIF p_action IN ('return','sellRented') THEN
    FOR b IN SELECT x FROM jsonb_array_elements(coalesce(s->'boats','[]')) x LOOP
      IF (b ? 'rentUntil') AND b->>'rentUntil' IS NOT NULL AND NOT coalesce((b->>'fishing')::boolean,false)
         AND ((p_action='return' AND (b->>'rentUntil')::numeric<=now_ms) OR (p_action='sellRented' AND b->>'id'=p_payload->>'boatId')) THEN
        rep := NULL;
        IF p_action='return' AND c->'boats'->'basic' IS NOT NULL THEN
          rep := jsonb_build_object('id',nextval('public.game_boat_ids'),'type','basic','fishing',false,'fishCount',0,'upgradeLevel',1);
          kept := kept||jsonb_build_array(rep);
        END IF;
        returned := returned||jsonb_build_array(jsonb_build_object('boatId',b->'id','type',b->'type','replacement',rep,'caught',0));
      ELSE kept := kept||jsonb_build_array(b); END IF;
    END LOOP;
    IF p_action='sellRented' AND jsonb_array_length(returned)=0 THEN RAISE EXCEPTION 'Ship is fishing'; END IF;
    s := s||jsonb_build_object('boats',kept);
    r := jsonb_build_object('returned',returned,'newCoins',s->'coins');
  ELSE RAISE EXCEPTION 'Invalid action'; END IF;
  UPDATE public.player_games SET state=s, updated_at=now() WHERE user_id=p_actor;
  r := r||jsonb_build_object('state',s);
  IF p_action<>'return' OR jsonb_array_length(returned)>0 THEN
    INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES (p_actor,p_actor,'rental:'||p_action,p_request,p_payload,r-'state');
  END IF;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.rental_ship(uuid,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rental_ship(uuid,text,jsonb,uuid) TO service_role;