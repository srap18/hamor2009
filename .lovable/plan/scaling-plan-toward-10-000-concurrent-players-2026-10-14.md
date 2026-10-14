# Scaling plan toward 10,000 concurrent players

## Measured now (real players, no synthetic load)
- 345 accounts, 343 active in last 24h, 235 active in last 15 minutes.
- Database: memory 8%, 39 connections of 240, no exhaustion alerts, ~8,200 audit entries per hour.
- Heaviest repeated work: theft check every 10s (was a full scan, now indexed), full game reload every 15s, alert list lookups, profile picture saves (~0.17s each).
- Estimated load per visible player: ~0.2 requests/second. At 10,000 players that is ~2,000 requests/second, each touching the database several times. Not proven safe.

## Already done (small, safe, no rule changes)
- Indexes for theft checks, alert lists and chat.
- Instant friend accept/decline with rollback on failure and double-tap guard.
- Full reload and enemy checks pause while the game is in the background.

## Phase 1 — Push updates instead of polling (where it pays off)
- Per-player private live channel announcing only "something changed": incoming theft, attack, crew help, friend request, new direct message, notification.
- Client reacts by calling the existing authenticated fetch — no game data in the push, so no new security surface and no duplicate rewards (all rewards stay in the existing row-locked transactions with request IDs).
- Keep polling as fallback but slow it: reload 15s -> 60s, theft 10s -> 45s while live channel is connected; instant catch-up fetch on reconnect and on returning to the tab. Event IDs already deduplicate.
- Keep polling as-is for monster arena (short-lived screen) and ticker.

## Phase 2 — Lighter server work
- Make the periodic reload return only changed parts (version check) instead of the full snapshot.
- Cache the hidden-staff list and leaderboard for ~30s per server instance.
- Store profile pictures as files instead of inline data.

## Phase 3 — Isolated load testing
- Run on a separate draft backend with synthetic accounts only; never touch the 400+ real players.
- Steps: 500 -> 1,000 -> 2,000 -> 5,000 -> 10,000 virtual players running read-only loops plus safe actions (friend requests, chat, crew gift, theft between test accounts).
- Record per stage: requests/second, p50/p95 latency, errors, database CPU/memory/connections, live-channel count and estimated cost. Stop and fix at the first failing stage.
- Also test: offline/online return, account switching, double requests.

## Limits to be honest about
- Virtual players are generated traffic, not real phones; real-device behaviour still needs checking.
- 10,000 live connections and the higher instance size increase Cloud usage cost; the exact figure comes from the stage measurements.
- Nothing is published without your approval. Economy, ships, inventory, attack/theft rules, crews, gifts, purchases and permissions are unchanged.
