CREATE TABLE public.game_chat_messages (
  id bigserial PRIMARY KEY,
  channel text NOT NULL,
  sender_id uuid NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.game_chat_messages TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.game_chat_messages_id_seq TO service_role;
ALTER TABLE public.game_chat_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX game_chat_channel_idx ON public.game_chat_messages(channel, id DESC);
CREATE INDEX game_chat_sender_idx ON public.game_chat_messages(sender_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.tribe_economy(p_actor uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  s jsonb; r jsonb; v_tribe uuid; v_leader uuid; key text; today text := to_char(now() AT TIME ZONE 'Asia/Riyadh','YYYY-MM-DD');
  dd jsonb; cnt integer; have numeric; cost jsonb; g text; gems jsonb; inv jsonb;
  free_logos text[] := ARRAY['logo2','logo3'];
  paid_logos text[] := ARRAY['logo24','logo21','logo22','logo23','logo17','logo14','logo19','logo15','logo18','logo16','logo20','logo1','logo4','logo5','logo6','logo7','logo9','logo10','logo12','logo13'];
BEGIN
  IF auth.role()<>'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
  PERFORM 1 FROM public.player_games WHERE user_id=p_actor FOR UPDATE;
  SELECT state INTO s FROM public.player_games WHERE user_id=p_actor AND NOT banned;
  IF s IS NULL THEN RAISE EXCEPTION 'Account suspended'; END IF;
  SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
  IF FOUND THEN RETURN r; END IF;
  IF (SELECT count(*) FROM public.game_audit WHERE actor_id=p_actor AND created_at>now()-interval '1 minute')>=60 THEN RAISE EXCEPTION 'Too many requests'; END IF;
  SELECT m.tribe_id, t.leader_id INTO v_tribe, v_leader FROM public.game_tribe_members m JOIN public.game_tribes t ON t.id=m.tribe_id WHERE m.player_id=p_actor;
  dd := coalesce(s->'tribeDonate','{}'::jsonb);
  IF dd->>'date' IS DISTINCT FROM today THEN dd := jsonb_build_object('date',today,'gold',0,'fish',0); END IF;

  IF p_action='donateGold' THEN
    IF v_tribe IS NULL THEN RAISE EXCEPTION 'Not in a tribe'; END IF;
    cnt := coalesce((dd->>'gold')::int,0); IF cnt>=10 THEN RAISE EXCEPTION 'Daily limit'; END IF;
    have := coalesce((s->>'coins')::numeric,0); IF have<200000 THEN RAISE EXCEPTION 'Insufficient'; END IF;
    dd := dd||jsonb_build_object('gold',cnt+1);
    s := s||jsonb_build_object('coins',have-200000,'tribeDonate',dd);
    UPDATE public.game_tribes SET donation=donation+1 WHERE id=v_tribe;
    UPDATE public.game_tribe_members SET donations=donations+1 WHERE tribe_id=v_tribe AND player_id=p_actor;
    r := jsonb_build_object('newBalance',have-200000,'goldToday',cnt+1);
  ELSIF p_action='donateFish' THEN
    IF v_tribe IS NULL THEN RAISE EXCEPTION 'Not in a tribe'; END IF;
    key := p_payload->>'fishKey';
    IF key IS NULL OR key !~ '^[A-Za-z]{2,30}$' OR key IN ('coins','balance','gems','boats','crew','weapons') THEN RAISE EXCEPTION 'Invalid fish'; END IF;
    cnt := coalesce((dd->>'fish')::int,0); IF cnt>=10 THEN RAISE EXCEPTION 'Daily limit'; END IF;
    IF jsonb_typeof(s->key)<>'number' THEN RAISE EXCEPTION 'Insufficient'; END IF;
    have := (s->>key)::numeric; IF have<5000 THEN RAISE EXCEPTION 'Insufficient'; END IF;
    dd := dd||jsonb_build_object('fish',cnt+1);
    s := s||jsonb_build_object(key,have-5000,'tribeDonate',dd);
    UPDATE public.game_tribes SET donation=donation+1 WHERE id=v_tribe;
    UPDATE public.game_tribe_members SET donations=donations+1 WHERE tribe_id=v_tribe AND player_id=p_actor;
    r := jsonb_build_object('newQty',have-5000,'fishToday',cnt+1);
  ELSIF p_action='exchangeGems' THEN
    key := p_payload->>'key';
    cost := CASE key WHEN 'bomb_atomic' THEN '{"topaz":30,"ruby":20,"emerald":20}'::jsonb WHEN 'lucky' THEN '{"topaz":20,"ruby":25}'::jsonb ELSE NULL END;
    IF cost IS NULL THEN RAISE EXCEPTION 'Invalid item'; END IF;
    gems := coalesce(s->'gems','{}'::jsonb);
    FOR g IN SELECT jsonb_object_keys(cost) LOOP
      IF coalesce((gems->>g)::numeric,0) < (cost->>g)::numeric THEN RAISE EXCEPTION 'Insufficient'; END IF;
      gems := gems||jsonb_build_object(g,(gems->>g)::numeric-(cost->>g)::numeric);
    END LOOP;
    IF key='bomb_atomic' THEN inv:=coalesce(s->'weapons','{}'); s:=s||jsonb_build_object('weapons',inv||jsonb_build_object(key,coalesce((inv->>key)::int,0)+1));
    ELSE inv:=coalesce(s->'crew','{}'); s:=s||jsonb_build_object('crew',inv||jsonb_build_object(key,coalesce((inv->>key)::int,0)+1)); END IF;
    s := s||jsonb_build_object('gems',gems);
    r := jsonb_build_object('newGems',gems);
  ELSIF p_action='buyTribeLogo' THEN
    key := p_payload->>'itemKey';
    IF NOT key = ANY(paid_logos) THEN RAISE EXCEPTION 'Invalid item'; END IF;
    IF coalesce((s->'ownedTribeLogos'->>key)::boolean,false) THEN RAISE EXCEPTION 'Already owned'; END IF;
    have := coalesce((s->>'balance')::numeric,0); IF have<10 THEN RAISE EXCEPTION 'Insufficient'; END IF;
    s := s||jsonb_build_object('balance',have-10,'ownedTribeLogos',coalesce(s->'ownedTribeLogos','{}')||jsonb_build_object(key,true));
    r := jsonb_build_object('newBalance',have-10);
  ELSIF p_action='setTribeLogo' THEN
    key := p_payload->>'logo';
    IF v_tribe IS NULL OR v_leader<>p_actor THEN RAISE EXCEPTION 'Leader only'; END IF;
    IF NOT (key = ANY(free_logos) OR (key = ANY(paid_logos) AND coalesce((s->'ownedTribeLogos'->>key)::boolean,false))) THEN RAISE EXCEPTION 'Logo not owned'; END IF;
    UPDATE public.game_tribes SET logo=key WHERE id=v_tribe;
    r := jsonb_build_object('ok',true,'logo',key);
  ELSIF p_action='setTribeStatement' THEN
    key := left(coalesce(p_payload->>'statement',''),200);
    IF v_tribe IS NULL OR v_leader<>p_actor THEN RAISE EXCEPTION 'Leader only'; END IF;
    IF key ~ '[<>]' THEN RAISE EXCEPTION 'Invalid text'; END IF;
    UPDATE public.game_tribes SET statement=key WHERE id=v_tribe;
    r := jsonb_build_object('ok',true);
  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;
  r := r||jsonb_build_object('state',s);
  UPDATE public.player_games SET state=s, updated_at=now() WHERE user_id=p_actor;
  INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,p_action,p_request,p_payload,r);
  RETURN r;
END;
$$;
REVOKE ALL ON FUNCTION public.tribe_economy(uuid,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tribe_economy(uuid,text,jsonb,uuid) TO service_role;