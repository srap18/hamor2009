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

- Keep the imported original fishing interface isolated in a sandboxed compatibility document rendered by the TanStack home route; preserve its layouts without exposing the former game's authentication, payments, or network services.
- Store imported original artwork as Lovable asset pointers and build the compatibility document from the checked-in sanitized source and asset manifest.
- Keep the game iframe opaque with scripts only; communicate through source-checked messages without exposing session tokens, because imported compatibility scripts are not an authentication boundary.
- Allow media playback only for the hosted original music asset in the iframe CSP; keep network calls blocked so sound does not reopen former services.
- Authoritative economy updates use one row-locked database transaction callable only by service role through authenticated server functions; never upload client snapshots, because player browsers cannot be trusted.
- Store administrator roles separately, verify them on every server admin operation, and keep append-only player and admin audit entries for accountability.
- Public home and auth pages lead to a named protected play route, preserving a single home route and client-side session hydration.
- Cross-player ship actions lock both player rows in stable order and expose only projected island data; combat animations run only after server acceptance, preventing false attacks and double spending.
- Owner and visitor combat effects consume a bounded authenticated projection of committed attack audits, deduplicate by event ID, and cancel on ocean changes; visual playback never submits attacks or changes inventory.
- Visitor attacker notices resolve names through the existing authenticated public island projection and use sequence-guarded replacement, so late profile responses cannot overwrite a newer attacker.
- Stopped-theft penalties live in a service-only table and are enforced by authenticated server functions using server time, so reloads and device-clock changes cannot bypass them.
- Task rewards and tier eligibility are defined and checked in the row-locked transaction, never accepted from client flags; rewards reconcile from the returned snapshot to avoid duplicate visual credit.
- Reuse the bundled game cover on sign-in screens; keep the play view free of an outer header to preserve the user's requested game area.
- Pin play to vertical gestures; preserve capped ocean sizing and scroll on short landscape screens. Constrain logo-grid tracks and artwork to stable square tiles so intrinsic image sizes cannot enlarge the picker.
- Project incoming notifications from the authenticated player's audit records and persist read timestamps in profile preferences; never reconnect the former notification network.
- Validate weapon package quantities and prices in the authoritative purchase transaction; displayed package prices are never trusted as payment inputs.
- Owner privileges remain in user_roles; delegated staff roles and explicit permission scopes live in admin_staff and are checked both by authenticated server functions and service-only audited transactions, never by role names or browser flags.
- Administration grants, sanctions, staff assignments and event creation run through one audited database transaction; event claims lock the event and player rows and enforce one claim per player. Gem grants use the original nested gems inventory.
- Keep the administration overview derived from real authorized data and its navigation scoped to existing permissions; reference-project presentation must not introduce synthetic counts or disconnected controls.
- Record daily gameplay activity in a dedicated server-owned timestamp on successful loads, throttled to five minutes; administrative economy changes must not count as player activity.
- Resolve staff assignments by verified account email only after checking owner permission, then use the audited transaction; expose staff emails only to staff-management-authorized callers.
- Keep home-screen icons derived from the approved game cover as Lovable asset pointers, linked through shared Apple metadata and a public web manifest so all entry pages support saved shortcuts.
- Enforce chat mute, duplicate normalization and send limits in a row-locked service-only transaction and insert trigger across global, tribe and private channels; authorize audited mute actions with sanctions permission.
- Credit tribe combat points from accepted actual damage in the combat transaction and project persisted daily counters; resolve toolbox healing through a trusted server definition rather than optional catalog fields.
- Temporary duration labels read existing expiry timestamps only in usage/detail surfaces; never add ocean overlays or change authoritative item lifetime/economy logic.
- Each used background type keeps one server-issued timer that keeps running when switched away; using another copy of the same type adds seven days to it, and countdowns use server time because device clocks are untrusted.
- Royal-ship gem trips are decided in the trip-finish transaction by a keyed per-trip hash, so clients cannot reroll or claim gems.
