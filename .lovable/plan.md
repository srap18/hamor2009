# Security fix: tribe tables readable by every signed-in player

## Deployment status (checked)
- https://hamor2009.lovable.app responds and its live game file contains the new 2-day ocean message timer (both places).
- Server rule: the attack transaction stores the ocean message for 2 days (172,800,000 ms), confirmed in the live database functions.
- Cleanup update is published; nothing else was changed.

## Findings
| Table | Policy | Rule today |
|---|---|---|
| game_tribes | tribes_read | any signed-in user, every row |
| game_tribe_members | tribe_members_read | any signed-in user, every row |

What a signed-in player could read directly (bypassing the game screen):
- Tribes: name, logo, description, level, total donation, creation date, and the leader's internal account ID.
- Members: which internal account ID belongs to which tribe, join date, each member's donations, attack and monster damage, and daily point counters.

Not exposed: emails, passwords, balances, ships, items, chat, purchases. Visitors who are not signed in get nothing (no policy for them).

Sensitivity: tribe names/logos/levels are public in-game anyway. Account IDs linked to tribes and per-member activity stats are not meant to be bulk-readable; low-to-medium risk, mainly privacy and enumeration.

Why it appears: the policies use "always true". The game never reads these tables from the browser; every tribe screen goes through the server, which uses its own privileged access and returns only what each screen needs. So the open policies are unused.

## Fix (smallest change, separate migration)
- Remove the two "read everything" policies.
- Remove direct read access on both tables for signed-in and anonymous visitors (server access unchanged).
- No data, balances, ships, items, membership, tribe functions, chat or admin permissions are touched.

## Testing
1. Before and after: count rows in tribes and members and fingerprint all player data; must match.
2. Signed-in normal player (real session, read-only): direct read of both tables returns nothing or permission denied.
3. Not signed in: direct read returns nothing or permission denied.
4. In-game, as the signed-in player: open the tribe screen, tribe list and ranking; confirm tribe name, logo, members and donations still show (read-only screens, no purchases or donations).
5. Re-run the security scan; both findings should clear.

## Rollback
One migration restoring the two policies and read grants exactly as they were.
