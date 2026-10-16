<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Sandbox sanitized layouts/assets; never expose former auth, payment or network services.
- Keep the scripts-only iframe opaque with source-checked, token-free messages; CSP blocks network and limits media to hosted music. Parent storage persists only the music preference because opaque frames cannot access storage.
- Economy uses service-only row-locked transactions via authenticated functions; never accept client snapshots.
- Shields guard active expiry before locked, audited consumption; combat checks expiry under target lock; reuse tools layout.
- Store admin roles separately; verify every server admin operation and keep append-only player/admin audits for accountability.
- Home/auth lead to protected play with client session hydration; public privacy renders independently for store review.
- Cross-player actions lock both rows in stable order; project islands only and animate accepted combat to prevent false attacks/double spending.
- Combat visuals/history use bounded authenticated audits; atomic history projects defender rows only to avoid duplicates. Deduplicate effects, cancel on ocean changes; never attack or alter stock.
- Visitor notices resolve attacker names through authenticated island projections; sequence guards prevent late responses replacing newer attackers.
- Stopped-theft penalties live in a service-only table and are enforced by authenticated server functions using server time, so reloads and device-clock changes cannot bypass them.
- Task rewards and tier eligibility are defined and checked in the row-locked transaction, never accepted from client flags; rewards reconcile from the returned snapshot to avoid duplicate visual credit.
- Reuse the cover on sign-in; play has no header. Profile helpers read lexical STATE and propagate errors; economy snapshots preserve identity to avoid false saves and reversions.
- Pin play to vertical gestures; preserve capped ocean sizing and scroll on short landscape screens. Constrain logo-grid tracks and artwork to stable square tiles so intrinsic image sizes cannot enlarge the picker.
- Project incoming notifications from the authenticated player's audit records and persist read timestamps in profile preferences; never reconnect the former notification network.
- Validate weapon package quantities and prices in the authoritative purchase transaction; displayed package prices are never trusted as payment inputs.
- Owner privileges remain in user_roles; delegated staff roles and explicit permission scopes live in admin_staff and are checked both by authenticated server functions and service-only audited transactions, never by role names or browser flags.
- Administration grants, sanctions, staff assignments and event creation run through one audited database transaction; event claims lock the event and player rows and enforce one claim per player. Gem grants use the original nested gems inventory.
- Admin data/navigation require scoped permissions. Code deletion uses audited archival, preserving rewards/redemptions; archived codes stay disabled.
- Track daily activity with a server-owned timestamp on successful loads, throttled to five minutes; admin economy changes never count as activity.
- Staff assignments require owner permission and verified email in audited transactions; staff emails require staff-management permission.
- Keep home-screen icons derived from the approved game cover as Lovable asset pointers, linked through shared Apple metadata and a public web manifest so all entry pages support saved shortcuts.
- Enforce chat mute, duplicate normalization and send limits in a row-locked service-only transaction and insert trigger across global, tribe and private channels; authorize audited mute actions with sanctions permission.
- Credit tribe combat points from accepted actual damage in the combat transaction and project persisted daily counters; resolve toolbox healing through a trusted server definition rather than optional catalog fields.
- Duration labels read server expiry timestamps in usage/detail views only; each background type has one server timer that keeps running when switched, extra copies add seven days.
- Royal-ship gem trips are decided once per trip by a keyed hash in the finish transaction and credited on top of fish, preventing rerolls and double claims.
- Public leaf heads use truthful SEO; no hidden keywords or other-game aliases.
- Bans live in service-only tables checked on load and sign-in; per-instance flood limits guard server functions.
- Live wake-ups are data-free DB pings on unguessable per-player topics; the game re-fetches via authenticated calls with slower polling fallback, so reconnects can't duplicate or lose events.
- Android app builds only in CI as an isolated Capacitor wrapper of the published site, keeping native deps out of the web bundle.

- Read all ranking rows in stable bounded batches, ranking fields only; no player cap.

- Social/tribe stars reuse game badges and authenticated reads; in-frame read markers avoid opaque-storage failures.
- Android store purchases go through the native Play Billing plugin in the parent page; the server verifies each receipt with Google, checks the account token, credits once per token/order in a service-only transaction, then consumes. iOS must use a separate Apple path; never accept a receipt from the other store.
