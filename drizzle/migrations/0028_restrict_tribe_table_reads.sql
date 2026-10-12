-- Tribe data is served only through authenticated server functions using service access.
-- Rollback: GRANT SELECT ON both tables TO anon, authenticated; recreate tribes_read / tribe_members_read FOR SELECT TO authenticated USING (true).
DROP POLICY IF EXISTS tribes_read ON public.game_tribes;
DROP POLICY IF EXISTS tribe_members_read ON public.game_tribe_members;
REVOKE SELECT ON public.game_tribes FROM anon, authenticated;
REVOKE SELECT ON public.game_tribe_members FROM anon, authenticated;