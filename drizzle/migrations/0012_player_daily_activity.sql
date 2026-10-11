ALTER TABLE public.player_games ADD COLUMN last_active_at timestamptz;
CREATE INDEX player_games_last_active_idx ON public.player_games (last_active_at);
COMMENT ON COLUMN public.player_games.last_active_at IS 'Server-observed gameplay requests; separate from economy updates and administrative grants.';