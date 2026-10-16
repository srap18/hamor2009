CREATE TABLE public.play_purchases (
  purchase_token text PRIMARY KEY,
  platform text NOT NULL DEFAULT 'android' CHECK (platform = 'android'),
  user_id uuid NOT NULL,
  product_id text NOT NULL,
  order_id text,
  credited numeric NOT NULL,
  test_purchase boolean NOT NULL DEFAULT false,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.play_purchases TO service_role;
ALTER TABLE public.play_purchases ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX play_purchases_order_uidx ON public.play_purchases(order_id) WHERE order_id IS NOT NULL;
CREATE INDEX play_purchases_user_idx ON public.play_purchases(user_id, created_at DESC);

-- Server-owned pack amounts (base + bonus); never accepted from the client.
CREATE OR REPLACE FUNCTION public.play_pack_credits(p_product text) RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE p_product WHEN 'bp1' THEN 6 WHEN 'bp2' THEN 12 WHEN 'bp3' THEN 62 WHEN 'bp4' THEN 130 WHEN 'bp5' THEN 400 ELSE NULL END::numeric
$$;

-- Credits a Google-verified purchase exactly once per purchase token.
CREATE OR REPLACE FUNCTION public.credit_play_purchase(p_user uuid, p_token text, p_order text, p_product text, p_test boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE amt numeric := public.play_pack_credits(p_product); s jsonb; prev public.play_purchases; nb numeric;
BEGIN
  IF amt IS NULL THEN RAISE EXCEPTION 'unknown product'; END IF;
  IF p_token IS NULL OR length(p_token) < 10 THEN RAISE EXCEPTION 'bad token'; END IF;
  SELECT state INTO s FROM public.player_games WHERE user_id = p_user FOR UPDATE;
  IF s IS NULL THEN RAISE EXCEPTION 'player not found'; END IF;
  SELECT * INTO prev FROM public.play_purchases WHERE purchase_token = p_token OR (p_order IS NOT NULL AND order_id = p_order) LIMIT 1;
  IF FOUND THEN
    IF prev.user_id <> p_user THEN RAISE EXCEPTION 'purchase belongs to another account'; END IF;
    RETURN jsonb_build_object('success', true, 'credited', 0, 'alreadyCredited', true, 'newBalance', coalesce((s->>'balance')::numeric,0), 'consumed', prev.consumed_at IS NOT NULL);
  END IF;
  nb := coalesce((s->>'balance')::numeric,0) + amt;
  s := s || jsonb_build_object('balance', nb, 'hasToppedUp', true);
  UPDATE public.player_games SET state = s, updated_at = now() WHERE user_id = p_user;
  INSERT INTO public.play_purchases(purchase_token, user_id, product_id, order_id, credited, test_purchase)
    VALUES (p_token, p_user, p_product, p_order, amt, coalesce(p_test,false));
  INSERT INTO public.game_audit(actor_id, player_id, action, request_id, details, result)
    VALUES (p_user, p_user, 'playPurchase', gen_random_uuid(), jsonb_build_object('product', p_product, 'order', p_order, 'test', coalesce(p_test,false)), jsonb_build_object('credited', amt, 'balance', nb));
  RETURN jsonb_build_object('success', true, 'credited', amt, 'alreadyCredited', false, 'newBalance', nb, 'consumed', false);
END $$;

CREATE OR REPLACE FUNCTION public.mark_play_purchase_consumed(p_token text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.play_purchases SET consumed_at = now() WHERE purchase_token = p_token AND consumed_at IS NULL
$$;

REVOKE ALL ON FUNCTION public.credit_play_purchase(uuid,text,text,text,boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_play_purchase_consumed(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_play_purchase(uuid,text,text,text,boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_play_purchase_consumed(text) TO service_role;