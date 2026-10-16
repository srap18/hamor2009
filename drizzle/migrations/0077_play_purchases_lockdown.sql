REVOKE ALL ON public.play_purchases FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.play_pack_credits(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_pack_credits(text) TO service_role;