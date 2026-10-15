CREATE OR REPLACE FUNCTION public.competition_delete(p_actor uuid, p_comp uuid, p_request uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r jsonb;
BEGIN
  IF auth.role() <> 'service_role' OR NOT public.admin_allowed(p_actor, 'events') THEN
    RAISE EXCEPTION 'غير مصرح لك بهذه العملية';
  END IF;
  SELECT result INTO r FROM public.game_audit WHERE actor_id = p_actor AND request_id = p_request;
  IF FOUND THEN RETURN r; END IF;
  DELETE FROM public.game_competitions WHERE id = p_comp;
  IF NOT FOUND THEN RAISE EXCEPTION 'المنافسة غير موجودة'; END IF;
  r := '{"ok":true}'::jsonb;
  INSERT INTO public.game_audit(actor_id, player_id, action, request_id, details, result)
  VALUES (p_actor, p_actor, 'panel:competition:delete', p_request, jsonb_build_object('competitionId', p_comp), r);
  RETURN r;
END
$$;
REVOKE ALL ON FUNCTION public.competition_delete(uuid, uuid, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.competition_delete(uuid, uuid, uuid) TO service_role;