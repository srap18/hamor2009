CREATE TABLE public.game_competitions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL,
 description text NOT NULL DEFAULT '',
 metric text NOT NULL CHECK (metric IN ('fishSold','fishCaught','fishType','attackDamage','attackCount','monsterDamage')),
 fish_key text,
 winners integer NOT NULL CHECK (winners BETWEEN 1 AND 100),
 reward jsonb NOT NULL,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 active boolean NOT NULL DEFAULT true,
 settled_at timestamptz,
 results jsonb NOT NULL DEFAULT '[]'::jsonb,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_competitions TO authenticated;
GRANT ALL ON public.game_competitions TO service_role;
ALTER TABLE public.game_competitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY competitions_read ON public.game_competitions FOR SELECT TO authenticated USING (active OR public.admin_allowed(auth.uid(),'events'));
CREATE INDEX game_audit_action_time ON public.game_audit(action, created_at);

CREATE OR REPLACE FUNCTION public.competition_scores(p_comp uuid)
RETURNS TABLE(player_id uuid, display_name text, score numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 WITH c AS (SELECT * FROM public.game_competitions WHERE id=p_comp AND (active OR public.admin_allowed(auth.uid(),'events') OR auth.role()='service_role'))
 SELECT a.actor_id, max(p.display_name), sum(CASE c.metric
   WHEN 'fishSold' THEN coalesce((a.result->>'totalEarned')::numeric,0)
   WHEN 'fishCaught' THEN coalesce((a.result->>'caught')::numeric,0)
   WHEN 'fishType' THEN CASE WHEN a.result->>'fishType'=c.fish_key THEN coalesce((a.result->>'caught')::numeric,0) ELSE 0 END
   WHEN 'attackDamage' THEN coalesce((a.result->>'totalDamage')::numeric,0)
   WHEN 'attackCount' THEN 1
   ELSE CASE WHEN a.details->>'weaponKey' IN ('bomb_atomic','missile_explosion') THEN 210000 ELSE coalesce((public.game_weapon_definition(a.details->>'weaponKey','{}'::jsonb)->>'damage')::numeric,0) END END) AS score
 FROM c JOIN public.game_audit a ON a.actor_id=a.player_id AND a.created_at>=c.starts_at AND a.created_at<c.ends_at
  AND a.action=CASE c.metric WHEN 'fishSold' THEN 'sellFish' WHEN 'fishCaught' THEN 'finishTrip' WHEN 'fishType' THEN 'finishTrip' WHEN 'monsterDamage' THEN 'attackMonster' ELSE 'applyAttack' END
 JOIN public.profiles p ON p.id=a.actor_id
 LEFT JOIN public.player_games g ON g.user_id=a.actor_id
 WHERE NOT coalesce(g.banned,false)
 GROUP BY a.actor_id HAVING sum(1)>0
 ORDER BY score DESC, a.actor_id LIMIT 100
$$;
REVOKE ALL ON FUNCTION public.competition_scores(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.competition_scores(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.competition_admin(p_actor uuid, p_action text, p_payload jsonb, p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r jsonb; cmp public.game_competitions%ROWTYPE; cat jsonb; rw jsonb; k text; n numeric; v numeric; s jsonb; w record; res jsonb:='[]'; rk integer:=0; cid uuid;
BEGIN
 IF auth.role()<>'service_role' OR NOT public.admin_allowed(p_actor,'events') THEN RAISE EXCEPTION 'غير مصرح لك بهذه العملية'; END IF;
 SELECT result INTO r FROM public.game_audit WHERE actor_id=p_actor AND request_id=p_request; IF FOUND THEN RETURN r; END IF;
 IF length(trim(coalesce(p_payload->>'reason','')))<3 THEN RAISE EXCEPTION 'اكتب سبب العملية'; END IF;
 SELECT data INTO cat FROM public.game_catalog WHERE id='original';
 IF p_action='competition:create' THEN
  rw:=p_payload->'reward'; k:=rw->>'key'; n:=(rw->>'amount')::numeric;
  IF length(trim(coalesce(p_payload->>'title','')))<2 OR (p_payload->>'endsAt')::timestamptz<=(p_payload->>'startsAt')::timestamptz OR n IS NULL OR n<=0 OR n<>floor(n) OR n>1000000 THEN RAISE EXCEPTION 'تحقق من بيانات المنافسة والجائزة'; END IF;
  IF p_payload->>'metric'='fishType' AND cat->'fishPrices'->(p_payload->>'fishKey') IS NULL THEN RAISE EXCEPTION 'اختر نوع السمك'; END IF;
  IF rw->>'type'='currency' THEN IF k NOT IN ('coins','balance','topaz','ruby','emerald') THEN RAISE EXCEPTION 'عملة غير صحيحة'; END IF;
  ELSIF rw->>'type'='bg' THEN IF cat->'bg'->k IS NULL OR n>1000 THEN RAISE EXCEPTION 'خلفية غير صحيحة'; END IF;
  ELSE RAISE EXCEPTION 'جائزة غير صحيحة'; END IF;
  INSERT INTO public.game_competitions(title,description,metric,fish_key,winners,reward,starts_at,ends_at,created_by)
  VALUES(left(p_payload->>'title',80),left(coalesce(p_payload->>'description',''),500),p_payload->>'metric',CASE WHEN p_payload->>'metric'='fishType' THEN p_payload->>'fishKey' END,(p_payload->>'winners')::integer,rw,(p_payload->>'startsAt')::timestamptz,(p_payload->>'endsAt')::timestamptz,p_actor) RETURNING id INTO cid;
  r:=jsonb_build_object('ok',true,'competitionId',cid);
 ELSIF p_action='competition:toggle' THEN
  UPDATE public.game_competitions SET active=(p_payload->>'active')::boolean WHERE id=(p_payload->>'competitionId')::uuid RETURNING id INTO cid;
  IF cid IS NULL THEN RAISE EXCEPTION 'المنافسة غير موجودة'; END IF; r:='{"ok":true}';
 ELSIF p_action='competition:settle' THEN
  SELECT * INTO cmp FROM public.game_competitions WHERE id=(p_payload->>'competitionId')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'المنافسة غير موجودة'; END IF;
  IF cmp.settled_at IS NOT NULL THEN RAISE EXCEPTION 'وُزعت جوائز هذه المنافسة مسبقًا'; END IF;
  IF now()<cmp.ends_at THEN RAISE EXCEPTION 'لم تنته المنافسة بعد'; END IF;
  k:=cmp.reward->>'key'; n:=(cmp.reward->>'amount')::numeric;
  FOR w IN SELECT * FROM public.competition_scores(cmp.id) WHERE score>0 LIMIT cmp.winners LOOP
   rk:=rk+1;
   SELECT state INTO s FROM public.player_games WHERE user_id=w.player_id FOR UPDATE;
   IF s IS NULL THEN CONTINUE; END IF;
   IF cmp.reward->>'type'='currency' THEN v:=least(1000000000,public.admin_currency_value(s,k)+n); s:=public.admin_currency_set(s,k,v);
   ELSE v:=least(100000,coalesce((s->'bgInventory'->>k)::numeric,0)+n); s:=s||jsonb_build_object('bgInventory',coalesce(s->'bgInventory','{}')||jsonb_build_object(k,v)); END IF;
   UPDATE public.player_games SET state=s,updated_at=now() WHERE user_id=w.player_id;
   res:=res||jsonb_build_array(jsonb_build_object('rank',rk,'playerId',w.player_id,'name',w.display_name,'score',w.score));
   INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,w.player_id,'competition:reward',gen_random_uuid(),jsonb_build_object('competitionId',cmp.id,'rank',rk),jsonb_build_object('reward',cmp.reward));
  END LOOP;
  UPDATE public.game_competitions SET settled_at=now(),results=res WHERE id=cmp.id;
  r:=jsonb_build_object('ok',true,'winners',res);
 ELSE RAISE EXCEPTION 'عملية غير متاحة'; END IF;
 INSERT INTO public.game_audit(actor_id,player_id,action,request_id,details,result) VALUES(p_actor,p_actor,'panel:'||p_action,p_request,p_payload,r);
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.competition_admin(uuid,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.competition_admin(uuid,text,jsonb,uuid) TO service_role;