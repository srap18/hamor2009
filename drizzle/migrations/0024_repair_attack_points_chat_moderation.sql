CREATE OR REPLACE FUNCTION public.game_toolbox_heal(k text) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE k WHEN 'toolbox_small' THEN 500 WHEN 'toolbox_medium' THEN 2000 WHEN 'toolbox_large' THEN 10000 WHEN 'toolbox_advanced' THEN 70000 ELSE NULL END $$;
REVOKE ALL ON FUNCTION public.game_toolbox_heal(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.game_toolbox_heal(text) TO service_role;
ALTER TABLE public.game_tribe_members ADD COLUMN attack_damage numeric NOT NULL DEFAULT 0, ADD COLUMN monster_damage numeric NOT NULL DEFAULT 0, ADD COLUMN attack_day text NOT NULL DEFAULT '', ADD COLUMN monster_day text NOT NULL DEFAULT '', ADD COLUMN attack_points_today numeric NOT NULL DEFAULT 0, ADD COLUMN monster_points_today numeric NOT NULL DEFAULT 0;
CREATE OR REPLACE FUNCTION public.credit_tribe_damage(p_actor uuid,p_damage numeric,p_monster boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.game_tribe_members%ROWTYPE; d text:=to_char(now() AT TIME ZONE 'Asia/Riyadh','YYYY-MM-DD'); old_damage numeric; points numeric; daily numeric; total_points numeric;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT * INTO m FROM public.game_tribe_members WHERE player_id=p_actor FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('tribeDonationCredited',0); END IF;
 old_damage:=CASE WHEN p_monster THEN m.monster_damage ELSE m.attack_damage END;
 points:=floor((old_damage+greatest(0,p_damage))/1000)-floor(old_damage/1000);
 daily:=CASE WHEN p_monster THEN CASE WHEN m.monster_day=d THEN m.monster_points_today ELSE 0 END ELSE CASE WHEN m.attack_day=d THEN m.attack_points_today ELSE 0 END END+points;
 UPDATE public.game_tribe_members SET donations=donations+points,attack_damage=attack_damage+CASE WHEN p_monster THEN 0 ELSE greatest(0,p_damage) END,monster_damage=monster_damage+CASE WHEN p_monster THEN greatest(0,p_damage) ELSE 0 END,attack_day=CASE WHEN p_monster THEN attack_day ELSE d END,monster_day=CASE WHEN p_monster THEN d ELSE monster_day END,attack_points_today=CASE WHEN p_monster THEN attack_points_today ELSE daily END,monster_points_today=CASE WHEN p_monster THEN daily ELSE monster_points_today END WHERE tribe_id=m.tribe_id AND player_id=p_actor RETURNING donations INTO total_points;
 UPDATE public.game_tribes SET donation=donation+points WHERE id=m.tribe_id;
 RETURN jsonb_build_object('tribeDonationCredited',points,'myDonationsTotal',total_points,'attackDonDay',d,'donDay',d)||CASE WHEN p_monster THEN jsonb_build_object('myMonsterDonToday',daily) ELSE jsonb_build_object('myAttackDonToday',daily) END;
END $$;
REVOKE ALL ON FUNCTION public.credit_tribe_damage(uuid,numeric,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.credit_tribe_damage(uuid,numeric,boolean) TO service_role;
DO $$ DECLARE def text; original text; BEGIN
 SELECT pg_get_functiondef('public.game_transaction(uuid,uuid,text,jsonb,uuid)'::regprocedure) INTO def; original:=def;
 def:=replace(def,'hp:=least(cap,hp+(d->>''heal'')::numeric);','hp:=least(cap,hp+public.game_toolbox_heal(key));');
 IF def=original THEN RAISE EXCEPTION 'Repair patch location missing'; END IF;
 original:=def;
 def:=replace(def,'dmg:=CASE WHEN key IN (''bomb_atomic'',''missile_explosion'') THEN 210000 ELSE (d->>''damage'')::numeric END;','dmg:=least((m->>''hp'')::numeric,CASE WHEN key IN (''bomb_atomic'',''missile_explosion'') THEN 210000 ELSE (d->>''damage'')::numeric END);');
 IF def=original THEN RAISE EXCEPTION 'Monster patch location missing'; END IF;
 original:=def;
 def:=replace(def,'UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_player;','IF p_action IN (''applyAttack'',''attackMonster'') THEN r:=r||public.credit_tribe_damage(p_actor,CASE WHEN p_action=''applyAttack'' THEN total ELSE dmg END,p_action=''attackMonster''); END IF; UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=p_player;');
 IF def=original THEN RAISE EXCEPTION 'Credit patch location missing'; END IF;
 EXECUTE def;
 SELECT pg_get_functiondef('public.tribe_transaction(uuid,text,jsonb,uuid)'::regprocedure) INTO def; original:=def;
 def:=replace(def,'''donations'', m.donations,','''donations'', m.donations, ''attackDonDay'',m.attack_day,''attackDonToday'',m.attack_points_today,''monsterDonDay'',m.monster_day,''monsterDonToday'',m.monster_points_today,');
 IF def=original THEN RAISE EXCEPTION 'Tribe projection patch location missing'; END IF;
 EXECUTE def;
END $$;
CREATE TABLE public.game_chat_mutes(player_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, muted_until timestamptz NOT NULL, reason text NOT NULL, actor_id uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.game_chat_mutes TO authenticated;
GRANT ALL ON public.game_chat_mutes TO service_role;
ALTER TABLE public.game_chat_mutes ENABLE ROW LEVEL SECURITY;
CREATE POLICY chat_mutes_read ON public.game_chat_mutes FOR SELECT TO authenticated USING(player_id=auth.uid() OR public.admin_allowed(auth.uid(),'sanctions'));
ALTER TABLE public.game_chat_messages ADD COLUMN request_id uuid;
CREATE UNIQUE INDEX chat_request_unique ON public.game_chat_messages(sender_id,request_id) WHERE request_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.normalize_game_chat(t text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT lower(regexp_replace(regexp_replace(regexp_replace(trim(t),'[[:space:]]+',' ','g'), '[ـًٌٍَُِّْ]','','g'),'(.)\1{2,}','\1','g')) $$;
CREATE OR REPLACE FUNCTION public.guard_game_chat() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM 1 FROM public.player_games WHERE user_id=NEW.sender_id AND NOT banned FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'الحساب موقوف أو غير موجود'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_chat_mutes WHERE player_id=NEW.sender_id AND muted_until>now()) THEN RAISE EXCEPTION 'أنت مكتوم في الشات حتى انتهاء مدة الكتم'; END IF;
 NEW.body:=trim(regexp_replace(NEW.body,'[<>]','','g'));
 IF length(NEW.body)<1 OR length(NEW.body)>300 THEN RAISE EXCEPTION 'الرسالة فارغة أو طويلة جدًا'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_chat_messages WHERE sender_id=NEW.sender_id AND created_at>now()-interval '2 seconds') THEN RAISE EXCEPTION 'انتظر ثانيتين قبل إرسال رسالة أخرى'; END IF;
 IF (SELECT count(*) FROM public.game_chat_messages WHERE sender_id=NEW.sender_id AND created_at>now()-interval '1 minute')>=20 THEN RAISE EXCEPTION 'وصلت حد الرسائل؛ انتظر دقيقة'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_chat_messages WHERE sender_id=NEW.sender_id AND created_at>now()-interval '1 minute' AND public.normalize_game_chat(body)=public.normalize_game_chat(NEW.body)) THEN RAISE EXCEPTION 'لا تكرر نفس الرسالة خلال دقيقة'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_game_chat_before_insert BEFORE INSERT ON public.game_chat_messages FOR EACH ROW EXECUTE FUNCTION public.guard_game_chat();
CREATE OR REPLACE FUNCTION public.send_game_chat(p_actor uuid,p_channel text,p_text text,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE other_id uuid; tribe_id uuid; msg_id bigint;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM 1 FROM public.player_games WHERE user_id=p_actor AND NOT banned FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'الحساب موقوف أو غير موجود'; END IF;
 IF EXISTS(SELECT 1 FROM public.game_chat_mutes WHERE player_id=p_actor AND muted_until>now()) THEN RAISE EXCEPTION 'أنت مكتوم في الشات حتى انتهاء مدة الكتم'; END IF;
 SELECT id INTO msg_id FROM public.game_chat_messages WHERE sender_id=p_actor AND request_id=p_request;
 IF FOUND THEN RETURN jsonb_build_object('ok',true,'id',msg_id); END IF;
 IF p_channel LIKE 'tribe:%' THEN
  tribe_id:=substr(p_channel,7)::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.game_tribe_members WHERE player_id=p_actor AND game_tribe_members.tribe_id=tribe_id) THEN RAISE EXCEPTION 'لست عضوًا في هذه القبيلة'; END IF;
 ELSIF p_channel LIKE 'dm:%' THEN
  SELECT CASE WHEN requester_id=p_actor THEN addressee_id ELSE requester_id END INTO other_id FROM public.game_friends WHERE status='accepted' AND (requester_id=p_actor OR addressee_id=p_actor) AND 'dm:'||least(requester_id,addressee_id)::text||'_'||greatest(requester_id,addressee_id)::text=p_channel LIMIT 1;
  IF other_id IS NULL THEN RAISE EXCEPTION 'يجب أن تكونا صديقين'; END IF;
 ELSIF p_channel<>'global' THEN RAISE EXCEPTION 'قناة غير صالحة'; END IF;
 INSERT INTO public.game_chat_messages(channel,sender_id,body,request_id) VALUES(p_channel,p_actor,p_text,p_request) RETURNING id INTO msg_id;
 RETURN jsonb_build_object('ok',true,'id',msg_id);
END $$;
CREATE OR REPLACE FUNCTION public.moderate_game_chat(p_actor uuid,p_player uuid,p_mute boolean,p_hours integer,p_reason text,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; expiry timestamptz;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR NOT public.admin_allowed(p_actor,'sanctions') THEN RAISE EXCEPTION 'ليس لديك صلاحية إدارة العقوبات'; END IF;
 PERFORM 1 FROM public.player_games WHERE user_id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'اللاعب غير موجود'; END IF;
 IF p_actor=p_player OR public.has_role(p_player,'admin') OR EXISTS(SELECT 1 FROM public.admin_staff WHERE user_id=p_player) THEN RAISE EXCEPTION 'لا يمكن كتم أعضاء الإدارة'; END IF;
 IF length(trim(coalesce(p_reason,'')))<3 OR length(p_reason)>200 OR p_hours IS NULL OR p_hours<1 OR p_hours>8760 THEN RAISE EXCEPTION 'تحقق من سبب الكتم ومدته'; END IF;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN RETURN r; END IF;
 expiry:=CASE WHEN p_mute THEN now()+make_interval(hours=>p_hours) ELSE now() END;
 INSERT INTO public.game_chat_mutes(player_id,muted_until,reason,actor_id) VALUES(p_player,expiry,p_reason,p_actor) ON CONFLICT(player_id) DO UPDATE SET muted_until=excluded.muted_until,reason=excluded.reason,actor_id=excluded.actor_id,updated_at=now();
 r:=jsonb_build_object('ok',true,'mutedUntil',expiry);
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_player,CASE WHEN p_mute THEN 'panel:chat:mute' ELSE 'panel:chat:unmute' END,p_request,jsonb_build_object('reason',p_reason,'hours',p_hours),r);
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.send_game_chat(uuid,text,text,uuid),public.moderate_game_chat(uuid,uuid,boolean,integer,text,uuid),public.guard_game_chat(),public.normalize_game_chat(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.send_game_chat(uuid,text,text,uuid),public.moderate_game_chat(uuid,uuid,boolean,integer,text,uuid),public.guard_game_chat(),public.normalize_game_chat(text) TO service_role;