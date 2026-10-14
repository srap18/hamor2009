CREATE INDEX IF NOT EXISTS player_games_state_steal_gin ON public.player_games USING gin (state jsonb_path_ops) WHERE banned = false;
CREATE INDEX IF NOT EXISTS game_audit_player_action_time ON public.game_audit (player_id, action, created_at DESC);
CREATE INDEX IF NOT EXISTS game_chat_messages_channel_id ON public.game_chat_messages (channel, id DESC);