CREATE TABLE public.game_friends (
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id),
  CHECK (status IN ('pending','accepted'))
);
GRANT ALL ON public.game_friends TO service_role;
ALTER TABLE public.game_friends ENABLE ROW LEVEL SECURITY;
CREATE INDEX game_friends_addressee_idx ON public.game_friends(addressee_id, status);