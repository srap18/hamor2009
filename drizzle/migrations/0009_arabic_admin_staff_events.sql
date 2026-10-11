CREATE TABLE public.admin_staff (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, role text NOT NULL DEFAULT 'moderator' CHECK(role IN ('manager','moderator')), permissions text[] NOT NULL DEFAULT ARRAY['players']::text[], assigned_by uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), CHECK(permissions <@ ARRAY['players','rewards','sanctions','events','logs']::text[]));
GRANT SELECT ON public.admin_staff TO authenticated; GRANT ALL ON public.admin_staff TO service_role;
ALTER TABLE public.admin_staff ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_self_read ON public.admin_staff FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE FUNCTION public.admin_allowed(p_actor uuid,p_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_role(p_actor,'admin') OR EXISTS(SELECT 1 FROM public.admin_staff WHERE user_id=p_actor AND p_permission=ANY(permissions)) $$;
REVOKE ALL ON FUNCTION public.admin_allowed(uuid,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.admin_allowed(uuid,text) TO authenticated,service_role;
CREATE TABLE public.admin_sanctions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), player_id uuid NOT NULL REFERENCES public.profiles(id), actor_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('warning','ban','unban')), reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.admin_sanctions TO authenticated; GRANT ALL ON public.admin_sanctions TO service_role;
ALTER TABLE public.admin_sanctions ENABLE ROW LEVEL SECURITY;
CREATE POLICY sanctions_read ON public.admin_sanctions FOR SELECT TO authenticated USING(player_id=auth.uid() OR public.admin_allowed(auth.uid(),'sanctions'));
CREATE TABLE public.game_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, description text NOT NULL DEFAULT '', reward jsonb NOT NULL, starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz NOT NULL, active boolean NOT NULL DEFAULT true, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.game_events TO authenticated; GRANT ALL ON public.game_events TO service_role;
ALTER TABLE public.game_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_read ON public.game_events FOR SELECT TO authenticated USING(active OR public.admin_allowed(auth.uid(),'events'));
CREATE TABLE public.game_event_claims (event_id uuid NOT NULL REFERENCES public.game_events(id), player_id uuid NOT NULL REFERENCES public.profiles(id), claimed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(event_id,player_id));
GRANT SELECT ON public.game_event_claims TO authenticated; GRANT ALL ON public.game_event_claims TO service_role;
ALTER TABLE public.game_event_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY claims_read ON public.game_event_claims FOR SELECT TO authenticated USING(player_id=auth.uid() OR public.admin_allowed(auth.uid(),'events'));
CREATE OR REPLACE FUNCTION public.admin_transaction(p_actor uuid,p_player uuid,p_action text,p_payload jsonb,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s jsonb; c jsonb; r jsonb; prev jsonb; perm text; bucket text; k text; n numeric; old_n numeric; target uuid; eid uuid; reward jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(3612026);
 perm:=CASE p_action WHEN 'grant' THEN 'rewards' WHEN 'sanction' THEN 'sanctions' WHEN 'event:create' THEN 'events' WHEN 'event:toggle' THEN 'events' WHEN 'staff:save' THEN 'staff' WHEN 'staff:remove' THEN 'staff' ELSE NULL END;
 IF perm IS NULL OR NOT public.admin_allowed(p_actor,perm) THEN RAISE EXCEPTION 'غير مصرح لك بهذه العملية'; END IF;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request; IF FOUND THEN RETURN r; END IF;
 IF length(trim(coalesce(p_payload->>'reason','')))<3 THEN RAISE EXCEPTION 'اكتب سبب العملية'; END IF;
 SELECT data INTO c FROM public.game_catalog WHERE id='original';
 IF p_action='grant' THEN
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_player) THEN RAISE EXCEPTION 'اللاعب غير موجود'; END IF;
  INSERT INTO public.player_games(user_id,state) VALUES(p_player,c->'initial') ON CONFLICT DO NOTHING;
  SELECT state INTO s FROM public.player_games WHERE user_id=p_player FOR UPDATE;
  k:=p_payload->>'key'; n:=(p_payload->>'amount')::numeric;
  IF n IS NULL OR n<0 OR n>1000000000 OR n<>floor(n) OR p_payload->>'mode' NOT IN ('add','set') THEN RAISE EXCEPTION 'قيمة غير صحيحة'; END IF;
  IF p_payload->>'type'='currency' THEN
   IF k NOT IN ('coins','balance','diamond','ruby','emerald','sapphire') THEN RAISE EXCEPTION 'عملة غير صحيحة'; END IF;
   old_n:=coalesce((s->>k)::numeric,0); IF p_payload->>'mode'='add' THEN n:=old_n+n; END IF;
   IF n>1000000000 THEN RAISE EXCEPTION 'تجاوز الحد المسموح'; END IF;
   s:=s||jsonb_build_object(k,n);
  ELSE
   bucket:=CASE p_payload->>'type' WHEN 'crew' THEN 'crew' WHEN 'weapon' THEN 'weapons' WHEN 'toolbox' THEN 'repairItems' WHEN 'bg' THEN 'bgInventory' ELSE NULL END;
   IF bucket IS NULL OR c->(p_payload->>'type')->k IS NULL THEN RAISE EXCEPTION 'غرض غير صحيح'; END IF;
   old_n:=coalesce((s->bucket->>k)::numeric,0); IF p_payload->>'mode'='add' THEN n:=old_n+n; END IF;
   IF n>100000 THEN RAISE EXCEPTION 'تجاوز الحد المسموح'; END IF;
   s:=s||jsonb_build_object(bucket,coalesce(s->bucket,'{}')||jsonb_build_object(k,n));
  END IF;
  UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_player;
  r:=jsonb_build_object('ok',true,'before',old_n,'after',n);
 ELSIF p_action='sanction' THEN
  IF p_player=p_actor OR public.has_role(p_player,'admin') OR EXISTS(SELECT 1 FROM public.admin_staff WHERE user_id=p_player) THEN RAISE EXCEPTION 'لا يمكن معاقبة أعضاء الإدارة'; END IF;
  IF p_payload->>'kind' NOT IN ('warning','ban','unban') THEN RAISE EXCEPTION 'عقوبة غير صحيحة'; END IF;
  INSERT INTO public.player_games(user_id,state) VALUES(p_player,c->'initial') ON CONFLICT DO NOTHING;
  PERFORM 1 FROM public.player_games WHERE user_id=p_player FOR UPDATE;
  IF p_payload->>'kind'<>'warning' THEN UPDATE public.player_games SET banned=(p_payload->>'kind'='ban'),updated_at=now() WHERE user_id=p_player; END IF;
  INSERT INTO public.admin_sanctions(player_id,actor_id,kind,reason) VALUES(p_player,p_actor,p_payload->>'kind',p_payload->>'reason'); r:='{"ok":true}';
 ELSIF p_action IN ('staff:save','staff:remove') THEN
  IF NOT public.has_role(p_actor,'admin') OR p_actor=p_player OR public.has_role(p_player,'admin') THEN RAISE EXCEPTION 'تعيين الإدارة متاح للمالك فقط ولا يمكن تعديل المالك'; END IF;
  IF p_action='staff:remove' THEN DELETE FROM public.admin_staff WHERE user_id=p_player;
  ELSE
   IF p_payload->>'role' NOT IN ('manager','moderator') OR jsonb_typeof(p_payload->'permissions')<>'array' OR NOT (p_payload->'permissions' <@ '["players","rewards","sanctions","events","logs"]'::jsonb) THEN RAISE EXCEPTION 'صلاحيات غير صحيحة'; END IF;
   INSERT INTO public.admin_staff(user_id,role,permissions,assigned_by) VALUES(p_player,p_payload->>'role',ARRAY(SELECT jsonb_array_elements_text(p_payload->'permissions')),p_actor) ON CONFLICT(user_id) DO UPDATE SET role=excluded.role,permissions=excluded.permissions,assigned_by=p_actor,updated_at=now();
  END IF; r:='{"ok":true}';
 ELSIF p_action='event:create' THEN
  reward:=p_payload->'reward'; n:=(reward->>'amount')::numeric; k:=reward->>'key';
  IF length(trim(p_payload->>'title'))<2 OR n IS NULL OR n<=0 OR n<>floor(n) OR n>1000000 OR (p_payload->>'endsAt')::timestamptz<=(p_payload->>'startsAt')::timestamptz THEN RAISE EXCEPTION 'تحقق من بيانات الفعالية والجائزة'; END IF;
  IF reward->>'type'='currency' THEN IF k NOT IN ('coins','balance','diamond','ruby','emerald','sapphire') THEN RAISE EXCEPTION 'عملة غير صحيحة'; END IF;
  ELSIF reward->>'type'='bg' THEN IF c->'bg'->k IS NULL OR n>1000 THEN RAISE EXCEPTION 'خلفية غير صحيحة'; END IF;
  ELSE RAISE EXCEPTION 'جائزة غير صحيحة'; END IF;
  INSERT INTO public.game_events(title,description,reward,starts_at,ends_at,created_by) VALUES(left(p_payload->>'title',80),left(coalesce(p_payload->>'description',''),500),reward,(p_payload->>'startsAt')::timestamptz,(p_payload->>'endsAt')::timestamptz,p_actor) RETURNING id INTO eid; r:=jsonb_build_object('ok',true,'eventId',eid);
 ELSIF p_action='event:toggle' THEN
  UPDATE public.game_events SET active=(p_payload->>'active')::boolean WHERE id=(p_payload->>'eventId')::uuid RETURNING id INTO eid; IF eid IS NULL THEN RAISE EXCEPTION 'الفعالية غير موجودة'; END IF; r:='{"ok":true}';
 END IF;
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,coalesce(p_player,p_actor),'panel:'||p_action,p_request,p_payload,r);
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.admin_transaction(uuid,uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.admin_transaction(uuid,uuid,text,jsonb,uuid) TO service_role;
CREATE FUNCTION public.claim_game_event(p_actor uuid,p_event uuid,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.game_events%ROWTYPE; s jsonb; c jsonb; r jsonb; k text; n numeric; value numeric; banned_player boolean;
BEGIN
 SELECT * INTO e FROM public.game_events WHERE id=p_event FOR UPDATE;
 IF NOT FOUND OR NOT e.active OR now()<e.starts_at OR now()>=e.ends_at THEN RAISE EXCEPTION 'الفعالية غير متاحة الآن'; END IF;
 SELECT data INTO c FROM public.game_catalog WHERE id='original';
 INSERT INTO public.player_games(user_id,state) VALUES(p_actor,c->'initial') ON CONFLICT DO NOTHING;
 SELECT state,banned INTO s,banned_player FROM public.player_games WHERE user_id=p_actor FOR UPDATE;
 IF banned_player THEN RAISE EXCEPTION 'الحساب موقوف'; END IF;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request; IF FOUND THEN RETURN r; END IF;
 IF EXISTS(SELECT 1 FROM public.game_event_claims WHERE event_id=p_event AND player_id=p_actor) THEN RAISE EXCEPTION 'استلمت جائزة هذه الفعالية مسبقًا'; END IF;
 k:=e.reward->>'key'; n:=(e.reward->>'amount')::numeric;
 IF e.reward->>'type'='currency' THEN value:=coalesce((s->>k)::numeric,0)+n; IF value>1000000000 THEN RAISE EXCEPTION 'رصيدك بلغ الحد المسموح'; END IF; s:=s||jsonb_build_object(k,value);
 ELSE value:=coalesce((s->'bgInventory'->>k)::numeric,0)+n; IF value>100000 THEN RAISE EXCEPTION 'مخزونك بلغ الحد المسموح'; END IF; s:=s||jsonb_build_object('bgInventory',coalesce(s->'bgInventory','{}')||jsonb_build_object(k,value)); END IF;
 UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_actor;
 INSERT INTO public.game_event_claims(event_id,player_id) VALUES(p_event,p_actor);
 r:=jsonb_build_object('ok',true,'reward',e.reward,'state',s);
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'event:claim',p_request,jsonb_build_object('eventId',p_event),r);
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.claim_game_event(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.claim_game_event(uuid,uuid,uuid) TO service_role;