CREATE OR REPLACE FUNCTION public.game_background_transition(s jsonb, p jsonb, request_id uuid, at_ms numeric) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE instances jsonb := '[]'; selected jsonb; bg text := p->>'bgId'; instance_id text := p->>'instanceId'; inv jsonb := coalesce(s->'bgInventory','{}'); qty integer; current_id text := s->>'activeBgInstanceId'; legacy_id text; war_kept boolean; existing_id text;
BEGIN
 IF jsonb_typeof(s->'usedBackgrounds')='array' THEN
  SELECT coalesce(jsonb_agg(v ORDER BY ord),'[]') INTO instances FROM jsonb_array_elements(s->'usedBackgrounds') WITH ORDINALITY e(v,ord) WHERE coalesce((v->>'expiresAt')::numeric,0)>at_ms;
 END IF;
 IF coalesce(s->>'activeBg','day')<>'day' AND coalesce((s->>'activeBgExpiryMs')::numeric,0)>at_ms AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(instances) v WHERE v->>'id'=current_id) THEN
  legacy_id:='legacy:'||(s->>'activeBg')||':'||(s->>'activeBgExpiryMs');
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(instances) v WHERE v->>'id'=legacy_id) THEN instances:=instances||jsonb_build_array(jsonb_build_object('id',legacy_id,'bgId',s->>'activeBg','expiresAt',s->'activeBgExpiryMs')); END IF;
  current_id:=legacy_id;
 END IF;
 IF instance_id IS NOT NULL THEN
  SELECT v INTO selected FROM jsonb_array_elements(instances) v WHERE v->>'id'=instance_id AND v->>'bgId'=bg;
  IF selected IS NULL THEN RAISE EXCEPTION 'Background instance expired or missing'; END IF;
 ELSE
  qty:=coalesce((inv->>bg)::integer,0); IF qty<1 THEN RAISE EXCEPTION 'Missing background'; END IF;
  inv:=inv||jsonb_build_object(bg,qty-1);
  SELECT v->>'id' INTO existing_id FROM jsonb_array_elements(instances) WITH ORDINALITY e(v,ord) WHERE v->>'bgId'=bg ORDER BY ord LIMIT 1;
  IF existing_id IS NOT NULL THEN
   SELECT coalesce(jsonb_agg(CASE WHEN v->>'id'=existing_id THEN v||jsonb_build_object('expiresAt',greatest((v->>'expiresAt')::numeric,at_ms)+604800000) ELSE v END ORDER BY ord),'[]') INTO instances FROM jsonb_array_elements(instances) WITH ORDINALITY e(v,ord);
   SELECT v INTO selected FROM jsonb_array_elements(instances) v WHERE v->>'id'=existing_id;
  ELSE
   selected:=jsonb_build_object('id',request_id::text,'bgId',bg,'startedAt',at_ms,'expiresAt',at_ms+604800000);
   instances:=instances||jsonb_build_array(selected);
  END IF;
 END IF;
 war_kept:=bg='nightLake' AND coalesce((s->>'_ownWarBgExpiry')::numeric,0)>at_ms;
 s:=s||jsonb_build_object('bgInventory',inv,'usedBackgrounds',instances,'activeBgInstanceId',current_id);
 IF NOT war_kept THEN
  s:=(s||jsonb_build_object('activeBg',bg,'activeBgExpiryMs',selected->'expiresAt','activeBgInstanceId',selected->>'id')) - '_ownWarBgType' - '_ownWarBgExpiry';
 END IF;
 RETURN jsonb_build_object('state',s,'activeBg',s->'activeBg','activeBgExpiryMs',s->'activeBgExpiryMs','newQty',coalesce((inv->>bg)::integer,0),'warKept',war_kept,'warCleared',NOT war_kept,'instanceId',selected->>'id');
END $$;
REVOKE EXECUTE ON FUNCTION public.game_background_transition(jsonb,jsonb,uuid,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.game_background_transition(jsonb,jsonb,uuid,numeric) TO service_role;