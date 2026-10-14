ALTER TABLE public.admin_sanctions DROP CONSTRAINT IF EXISTS admin_sanctions_kind_check;
ALTER TABLE public.admin_sanctions ADD CONSTRAINT admin_sanctions_kind_check CHECK (kind IN ('warning','ban','unban','tempban','permban','hardban','deviceban','deviceunban','ipunban'));

CREATE TABLE public.game_bans (
  player_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('temporary','permanent','hard')),
  banned_until timestamptz,
  reason text NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_bans TO authenticated;
GRANT ALL ON public.game_bans TO service_role;
ALTER TABLE public.game_bans ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_bans_read ON public.game_bans FOR SELECT TO authenticated USING (player_id = auth.uid() OR public.admin_allowed(auth.uid(),'sanctions'));

CREATE TABLE public.game_devices (
  device_hash text NOT NULL CHECK (length(device_hash) BETWEEN 32 AND 128),
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ip text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_hash, player_id)
);
CREATE INDEX game_devices_player_idx ON public.game_devices(player_id);
CREATE INDEX game_devices_ip_idx ON public.game_devices(ip);
GRANT SELECT ON public.game_devices TO authenticated;
GRANT ALL ON public.game_devices TO service_role;
ALTER TABLE public.game_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_devices_read ON public.game_devices FOR SELECT TO authenticated USING (public.admin_allowed(auth.uid(),'sanctions'));

CREATE TABLE public.game_banned_devices (
  device_hash text PRIMARY KEY,
  player_id uuid,
  reason text NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_banned_devices TO authenticated;
GRANT ALL ON public.game_banned_devices TO service_role;
ALTER TABLE public.game_banned_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_banned_devices_read ON public.game_banned_devices FOR SELECT TO authenticated USING (public.admin_allowed(auth.uid(),'sanctions'));

CREATE TABLE public.game_banned_ips (
  ip text PRIMARY KEY,
  player_id uuid,
  reason text NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_banned_ips TO authenticated;
GRANT ALL ON public.game_banned_ips TO service_role;
ALTER TABLE public.game_banned_ips ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_banned_ips_read ON public.game_banned_ips FOR SELECT TO authenticated USING (public.admin_allowed(auth.uid(),'sanctions'));

CREATE TABLE public.game_banned_emails (
  email text PRIMARY KEY,
  player_id uuid,
  reason text NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_banned_emails TO authenticated;
GRANT ALL ON public.game_banned_emails TO service_role;
ALTER TABLE public.game_banned_emails ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_banned_emails_read ON public.game_banned_emails FOR SELECT TO authenticated USING (public.admin_allowed(auth.uid(),'sanctions'));

-- One audited, row-locked ban operation for every ban type.
CREATE OR REPLACE FUNCTION public.game_ban_admin(p_actor uuid, p_player uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb; v_reason text := trim(coalesce(p_payload->>'reason','')); v_kind text; v_hours int; v_until timestamptz; v_email text; v_dev text; n_dev int := 0; n_ip int := 0;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' OR NOT public.admin_allowed(p_actor,'sanctions') THEN RAISE EXCEPTION 'ليس لديك صلاحية إدارة العقوبات'; END IF;
  IF length(v_reason) < 3 OR length(v_reason) > 200 THEN RAISE EXCEPTION 'اكتب سبب العملية (3 أحرف على الأقل)'; END IF;
  SELECT result INTO r FROM public.game_audit WHERE actor_id = p_actor AND request_id = p_request;
  IF FOUND THEN RETURN r; END IF;
  PERFORM 1 FROM public.player_games WHERE user_id = p_player FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'اللاعب غير موجود'; END IF;
  IF p_action IN ('ban:apply','device:ban') AND (p_actor = p_player OR public.has_role(p_player,'admin') OR EXISTS (SELECT 1 FROM public.admin_staff WHERE user_id = p_player)) THEN
    RAISE EXCEPTION 'لا يمكن حظر أعضاء الإدارة أو حسابك';
  END IF;

  IF p_action = 'ban:apply' THEN
    v_kind := p_payload->>'kind';
    IF v_kind NOT IN ('temporary','permanent','hard') THEN RAISE EXCEPTION 'نوع حظر غير صحيح'; END IF;
    IF v_kind = 'temporary' THEN
      v_hours := (p_payload->>'hours')::int;
      IF v_hours IS NULL OR v_hours < 1 OR v_hours > 8760 THEN RAISE EXCEPTION 'مدة الحظر من ساعة إلى سنة'; END IF;
      v_until := now() + make_interval(hours => v_hours);
    END IF;
    UPDATE public.player_games SET banned = true WHERE user_id = p_player;
    INSERT INTO public.game_bans(player_id, kind, banned_until, reason, actor_id) VALUES (p_player, v_kind, v_until, v_reason, p_actor)
      ON CONFLICT (player_id) DO UPDATE SET kind = excluded.kind, banned_until = excluded.banned_until, reason = excluded.reason, actor_id = excluded.actor_id, created_at = now();
    IF v_kind = 'hard' THEN
      v_email := lower(trim(coalesce(p_payload->>'email','')));
      IF v_email <> '' THEN
        INSERT INTO public.game_banned_emails(email, player_id, reason, actor_id) VALUES (v_email, p_player, v_reason, p_actor) ON CONFLICT (email) DO NOTHING;
      END IF;
      -- Only devices/IPs not shared by many accounts, to avoid blocking innocent players.
      INSERT INTO public.game_banned_devices(device_hash, player_id, reason, actor_id)
        SELECT d.device_hash, p_player, v_reason, p_actor FROM public.game_devices d
        WHERE d.player_id = p_player AND (SELECT count(*) FROM public.game_devices x WHERE x.device_hash = d.device_hash) <= 5
        ON CONFLICT (device_hash) DO NOTHING;
      GET DIAGNOSTICS n_dev = ROW_COUNT;
      INSERT INTO public.game_banned_ips(ip, player_id, reason, actor_id)
        SELECT DISTINCT d.ip, p_player, v_reason, p_actor FROM public.game_devices d
        WHERE d.player_id = p_player AND d.ip <> '' AND d.last_seen > now() - interval '30 days'
          AND (SELECT count(DISTINCT x.player_id) FROM public.game_devices x WHERE x.ip = d.ip) <= 3
        ON CONFLICT (ip) DO NOTHING;
      GET DIAGNOSTICS n_ip = ROW_COUNT;
    END IF;
    INSERT INTO public.admin_sanctions(player_id, actor_id, kind, reason)
      VALUES (p_player, p_actor, CASE v_kind WHEN 'temporary' THEN 'tempban' WHEN 'permanent' THEN 'permban' ELSE 'hardban' END, v_reason);
    r := jsonb_build_object('ok', true, 'kind', v_kind, 'until', v_until, 'devices', n_dev, 'ips', n_ip);

  ELSIF p_action = 'ban:lift' OR p_action = 'ban:expire' THEN
    UPDATE public.player_games SET banned = false WHERE user_id = p_player;
    DELETE FROM public.game_bans WHERE player_id = p_player;
    DELETE FROM public.game_banned_devices WHERE player_id = p_player;
    DELETE FROM public.game_banned_ips WHERE player_id = p_player;
    DELETE FROM public.game_banned_emails WHERE player_id = p_player;
    INSERT INTO public.admin_sanctions(player_id, actor_id, kind, reason) VALUES (p_player, p_actor, 'unban', v_reason);
    r := jsonb_build_object('ok', true);

  ELSIF p_action = 'device:ban' OR p_action = 'device:unban' THEN
    v_dev := p_payload->>'device';
    IF v_dev IS NULL OR NOT EXISTS (SELECT 1 FROM public.game_devices WHERE device_hash = v_dev AND player_id = p_player) AND p_action = 'device:ban' THEN RAISE EXCEPTION 'الجهاز غير مرتبط بهذا اللاعب'; END IF;
    IF p_action = 'device:ban' THEN
      INSERT INTO public.game_banned_devices(device_hash, player_id, reason, actor_id) VALUES (v_dev, p_player, v_reason, p_actor)
        ON CONFLICT (device_hash) DO UPDATE SET reason = excluded.reason, actor_id = excluded.actor_id;
    ELSE
      DELETE FROM public.game_banned_devices WHERE device_hash = v_dev;
    END IF;
    INSERT INTO public.admin_sanctions(player_id, actor_id, kind, reason) VALUES (p_player, p_actor, CASE WHEN p_action = 'device:ban' THEN 'deviceban' ELSE 'deviceunban' END, v_reason);
    r := jsonb_build_object('ok', true);

  ELSIF p_action = 'ip:unban' THEN
    DELETE FROM public.game_banned_ips WHERE ip = coalesce(p_payload->>'ip','');
    INSERT INTO public.admin_sanctions(player_id, actor_id, kind, reason) VALUES (p_player, p_actor, 'ipunban', v_reason);
    r := jsonb_build_object('ok', true);
  ELSE
    RAISE EXCEPTION 'عملية غير متاحة';
  END IF;

  INSERT INTO public.game_audit(actor_id, player_id, action, request_id, details, result)
    VALUES (p_actor, p_player, 'panel:' || p_action, p_request, p_payload - 'email', r);
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.game_ban_admin(uuid, uuid, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.game_ban_admin(uuid, uuid, text, jsonb, uuid) TO service_role;

-- Called on each game load: records the device, expires temporary bans, and reports blocks.
CREATE OR REPLACE FUNCTION public.game_access_check(p_player uuid, p_device text, p_ip text, p_ua text, p_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.game_bans; staff boolean;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF p_device IS NOT NULL AND length(p_device) BETWEEN 32 AND 128 THEN
    INSERT INTO public.game_devices(device_hash, player_id, ip, user_agent) VALUES (p_device, p_player, coalesce(p_ip,''), left(coalesce(p_ua,''),300))
      ON CONFLICT (device_hash, player_id) DO UPDATE SET ip = excluded.ip, user_agent = excluded.user_agent, last_seen = now();
  END IF;
  SELECT * INTO b FROM public.game_bans WHERE player_id = p_player FOR UPDATE;
  IF FOUND AND b.kind = 'temporary' AND b.banned_until <= now() THEN
    UPDATE public.player_games SET banned = false WHERE user_id = p_player;
    DELETE FROM public.game_bans WHERE player_id = p_player;
    INSERT INTO public.game_audit(actor_id, player_id, action, request_id, details, result)
      VALUES (p_player, p_player, 'ban:expired', gen_random_uuid(), jsonb_build_object('until', b.banned_until), '{"ok":true}');
    b := NULL;
  END IF;
  IF b.player_id IS NOT NULL THEN
    RETURN jsonb_build_object('blocked', true, 'kind', b.kind, 'until', b.banned_until, 'reason', b.reason);
  END IF;
  staff := public.has_role(p_player,'admin') OR EXISTS (SELECT 1 FROM public.admin_staff WHERE user_id = p_player);
  IF NOT staff THEN
    IF EXISTS (SELECT 1 FROM public.game_banned_devices WHERE device_hash = p_device) THEN RETURN jsonb_build_object('blocked', true, 'kind', 'device'); END IF;
    IF coalesce(p_ip,'') <> '' AND EXISTS (SELECT 1 FROM public.game_banned_ips WHERE ip = p_ip) THEN RETURN jsonb_build_object('blocked', true, 'kind', 'ip'); END IF;
    IF coalesce(p_email,'') <> '' AND EXISTS (SELECT 1 FROM public.game_banned_emails WHERE email = lower(p_email)) THEN RETURN jsonb_build_object('blocked', true, 'kind', 'email'); END IF;
  END IF;
  RETURN jsonb_build_object('blocked', false);
END $$;
REVOKE ALL ON FUNCTION public.game_access_check(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.game_access_check(uuid, text, text, text, text) TO service_role;

-- Sign-in / sign-up preflight: only answers whether this email/device/IP is blocked.
CREATE OR REPLACE FUNCTION public.game_signup_blocked(p_email text, p_device text, p_ip text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.game_banned_emails WHERE email = lower(trim(coalesce(p_email,''))))
      OR EXISTS (SELECT 1 FROM public.game_banned_devices WHERE device_hash = coalesce(p_device,''))
      OR (coalesce(p_ip,'') <> '' AND EXISTS (SELECT 1 FROM public.game_banned_ips WHERE ip = p_ip));
$$;
REVOKE ALL ON FUNCTION public.game_signup_blocked(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.game_signup_blocked(text, text, text) TO service_role;