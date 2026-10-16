# Original fishing game import

## Social alerts and ship percentages
- [x] Enlarge ship percentage labels from 6.5px to bold 9px without resizing bars or ocean.
- [x] Reuse task/notification stars for private/friend and tribe-message/join-request alerts; refresh friends before unread checks and keep session read markers inside opaque frame. Authenticated owner UI read one real pending friend request and showed its star. Isolated incoming-message and join-request inputs verified independent read/clear and pending-request retention; 428×712 and 320×568 had no horizontal overflow or runtime errors. No real messages/requests sent, no physical-device test, no player-data mutations or publishing; read markers reset on reopening.

## Atomic attack history
- [x] Add transparent strip beside ocean sign and ten-entry history using accepted atomic attacks only; defender-side audit projection prevents duplicate attacker-side entries and incorrect defender names.
- [x] Authenticated live Chromium verified latest attack names, ten history rows, opening/closing, 390×844 placement below HUD beside sign, 320×568 without lateral overflow and desktop rendering. No runtime errors; build OK. No attacks or player-property changes; no physical-device test or publishing.

## Attack shields
- [x] Prevent activation/extension while any shield is active. Rolled-back server transaction passed three durations, nine cross-type rejections preserving full state, three replay checks and three expiry releases. Isolated UI test passed disabled activation and expiry re-enable; build OK. No lasting player changes or publishing; no live browser activation performed.
- [x] Add approved durations/currencies, nautical icon, store/inventory activation and audited server-time attack protection.
- [x] Rolled-back server test on owner-owned accounts verified all three prices, stock consumption, duration stacking, replay, missing stock, attack rejection without weapon spending and expired-shield release. No lasting player changes. Authenticated 390×844 Chromium verified three loaded icons, placement, 24h price and purchase confirmation with no errors/overflow; no live purchase or physical-device test. Build OK; not published.

## Reference administration and gift codes
- [x] Match reference slate sidebar, emerald quick creation, fuchsia bundle creation, amber archive/search and compact code lists; existing game catalog only, no gameplay changes.
- [x] Add rewards-authorized paginated users (avatar/name/player number/time), archived code details and service-only audited, row-locked archival with replay protection; no reward withdrawal.
- [x] Authenticated owner UI created an already-expired one-gold test code without redemption, archived it and read back disabled/zero users; real 189-user code rendered 50 rows and Next. Bulk confirmation cancelled without touching real codes. Chromium 390×844 had no lateral overflow; no runtime errors; build OK. Physical phone and actual bulk archival not exercised. QA_PANEL_1792130429 remains archived with audit; no player balances/inventory changed and no publishing.

## Complete player ranking
- [x] Remove the fixed 100-player server cap using stable bounded ranking-only batches; preserve staff exclusions and appearance.
- [x] Authenticated phone-size Chromium traversed all 107 pages: ranks 101–105 appeared, final rank 531 displayed with Next disabled, Previous returned 526–530. No runtime errors; build OK. No player-data changes or publishing.

## Search indexing
- [x] Compared Pirate Kings vocabulary; corrected public description, search terms, truthful VideoGame/WebSite schema and auth canonical while preserving the approved title and visible UI. No gameplay or account changes.
- [x] Google Search Console confirms homepage indexed, mobile crawl successful, matching canonical and sitemap with zero errors/warnings. Preview HTML, JSON-LD and required terms validated; browser shows unchanged entry text. Keyword metadata is ignored by Google and cannot guarantee rankings. Changes remain unpublished.

## Profile save regression
- [x] Fixed lexical STATE profile saves, propagated failures and protected identity from stale economy/code snapshots. Real ccx13zx UI name change and gallery upload/crop matched server/database readback; reload, fresh browser, periodic refresh and invalid-name rejection passed with no runtime errors. Gold/balance unchanged. Test name «فحص الحفظ» and test avatar remain; no data restoration or publish. Build OK.

## Observer combat effects
- [x] Add a transparent visitor attacker notice; authenticated browser with isolated visual events verified ten-second dismissal, immediate replacement, stale-name response protection, safe text and ocean-switch cleanup with no runtime errors. No live attack or player-data changes; build OK, preview only.
- [x] Show audit-projected accepted missiles and impacts to owners and visitors with independent two-second polling, event deduplication and ocean-switch cancellation. Authenticated browser read flow and isolated owner/visitor visual simulation passed with no runtime errors; no live multi-account attack was performed or player combat/economy changed. Build OK; preview only.

## Theft synchronization and premium entry
- [x] Show incoming thefts without reopening and enforce the stopped-thief one-hour boat penalty with server time; direct authenticated access to the penalty action is blocked. A full live two-player theft was not run because no second isolated signed-in session was available.
- [x] Add premium loading, sign-in and install-guidance screens without changing the ocean or economy; phone, desktop and signed-in play rendering verified.

## Device screen sizing
- [x] Persist the cropped player picture to the authenticated profile and restore it after reopening; keep public player/friend surfaces on the same saved picture path.
- [x] Keep top and bottom controls inside safe edges on narrow/cut-out screens, with compact icon sizing below 430px while leaving ocean artwork dimensions and aspect unchanged.
- [x] Compared Pirate Kings fixed viewport/vertical gesture strategy; pinned the game viewport, blocked sideways panning, and preserved existing ocean width/art alignment. Short landscape uses vertical scrolling, not whole-game scaling.
- [x] Authenticated Chromium checks passed at 320×568, 390×844, 430×932, 768×1024, 1280×900 and 844×390: no horizontal document overflow/scroll or runtime errors; landscape lower controls reachable and background shop visible. Portrait/tablet/desktop artwork rectangles unchanged; build OK. No purchases or player-property mutations; physical iOS/Android touch gestures not tested.

## Temporary duration presentation
- [x] Restrict remaining times to the owner and preserve independent countdowns per used background copy, leaving unused stock untouched.
- [x] Isolated PostgreSQL tests verify five-copy stock, independent activations, resume without consumption/reset, exact expiry rejection, legacy preservation and unchanged economy. Authenticated UI and isolated response checks verify visitor-hidden counters and used-copy selection; no real activation/persistent roundtrip performed on player data.
- [x] Display background purchase duration and remaining days at temporary-item usage locations only, without ocean overlays or economy changes.
- [x] Authenticated store/detail labels and isolated background, burnt background, assigned crew with zero inventory, trader and message expiry labels verified; no visible ocean counters, no runtime errors, build OK. No purchase or player inventory mutation performed.

## Repair, attack points and chat moderation
- [x] Correct trusted friend-box healing; all four boxes verified on own/friend ships with capacity caps and retry idempotency. Medium-box browser test confirms 2000 healing, single inventory deduction and reload persistence. Combat credits persisted tribe points from actual damage, including overkill protection.
- [x] Add Arabic sanctions-section chat mute/unmute with days/hours, reason and audit labels. Server locks enforce all-channel mutes, two-second cooldown, 20/minute cap and normalized duplicate protection; reference-inspired durations without unrelated reference restrictions.
- [x] Isolated server tests verify PvP/monster credits, replay rejection, global/tribe/DM sends, normalized duplicates, mute/unmute, unauthorized moderation rejection and six concurrent sends admitting one. Browser verifies admin mute/unmute blocking/restoring actual player sends and medium repair persistence; no runtime errors. Temporary players, tribes, messages and test audits removed. Minute-cap and timed expiry branches are implemented but not independently end-to-end tested.

## Administration access and daily activity
- [x] Add role-scoped game administration button without restoring the outer header; browser verified hidden for a player and present for owner and delegated staff.
- [x] Simplify grants with preset amounts and confirmation; exact player and last-24-hours activity counts with a separate server-observed activity timestamp. Browser verified activity and grant presets.
- [x] Resolve staff by verified email with server authorization and audited assignment; isolated account assignment and permission-filtered navigation verified, account and audit test records removed.

## Pirate Kings administration appearance
- [x] Match the reference sidebar, dark palette, overview and compact section layout while retaining this game's real counters, actions and permissions; all six sections and player selection browser-verified authenticated, with no horizontal overflow or runtime errors.

## Notifications and weapon purchases
- [x] Restore audit-backed notifications and unread indicators without former network services; received gifts and saved read status browser-verified. Unsupported friend/tribe services remain unavailable.
- [x] Repair weapon purchases and verify all nine weapons, atomic/message package prices, gold checkout, balance deductions and inventory persistence with an isolated account and no runtime errors.

## Expanded Arabic administration
- [x] Arabic sectioned administration, player search and currency/background grants; original background thumbnails verified loaded.
- [x] Audited sanctions, events and owner-controlled staff permissions. Currency grants and event claims use the game's nested gemstone fields.
- [x] Verify owner grants, event persistence and duplicate-claim prevention; isolated staff account verified sanctions, assignment, server rejection of forbidden grants and effective access revocation.

## Game branding
- [x] Rename visible game branding and page titles; add the named nautical cover. Browser verified sign-in title, complete image loading and no horizontal overflow; preview build OK.

## Online accounts and secure administration
- [x] Separate ocean fleet slots and scale ship hitboxes relative to the ocean artwork; browser-verified three docked/fishing ships, large vessels, periodic refresh and real-player island visits.
- [x] Repair server-authoritative task claims, duplicate rejection, completion checks, tier unlock/save and persistence. Browser-verified first tier and sale rating agreement; sales use trusted server rating, not submitted freshness. Legacy boat sale now uses the server without renumbering boats. Re-ran all five crew, monster/player attack, repair and replay checks with no runtime errors; temporary QA users removed. Unsupported tribe/payment/steal/rental/ad/exchange services remain unavailable, and later-tier tasks depending on them are not claimed as working.
- [x] Repair and browser-test assignment of all five ship crew types, global fish trader activation, duplicate-assignment prevention, crew persistence, sailor trip timing, rename, monster attacks/retaliation/repair/gift, real-player atomic and message explosions, saved attack messages, and friend repairs. Duplicate weapon requests do not spend twice; self-target sign writes are rejected. Temporary QA accounts removed; no runtime errors observed. This is bounded verification, not a claim that every legacy action works.
- [x] Add verified email/Google accounts, profiles, and password recovery. Email/Google enabled; password login tested. Actual email-link delivery/consumption and Google consent remain user-side checks.
- [x] Move balances, inventory, fishing, and purchases to server-authoritative transactions; validated quantities, prices, locks, idempotency, and action limits. Unsupported former services fail closed.
- [x] Add role-checked player administration: balances, item inventory, suspension, player details, and read-only audit history.
- [x] Invite the requested owner account and assign its administrator role securely; invitation sent and owner admin flow verified.
- [x] Verify account, shop, background activation, fishing catch, persistence, logout, forbidden admin access, role escalation denial, direct economy mutation denial, and duplicate reward handling. Temporary QA accounts removed.

- [x] Fix local shop purchases with balance and gold, background activation, and saved inventory; verified balance checkout through original buttons, gold purchases, insufficient funds, and reload persistence.

- [x] Restore original artwork through hosted assets (231 images and icons).
- [x] Integrate 33 original screens and local gameplay, isolated from the former service.
- [x] Verify home, fishing, warehouse, shop, ship market, inventory, tribe, rewards, and persistence.

Online accounts and authoritative personal game persistence are connected. Real-player island visits, ship attacks, crew assignment and repairs now use authoritative transactions with periodic refresh, not real-time multiplayer. Monster encounters are personal, not shared tribe battles. Chat, tribe services, real payments, and other unsupported former service actions remain unavailable. Crew assignment and sailor timing were verified; not every legacy crew effect has been implemented or verified server-side. The original compatibility interface remains isolated from former services. Security linter notes are intentional: the server-only catalog has no client policy; the self-scoped role reader is accessible for authorization checks, not mutations. No absolute anti-hacking guarantee is made.- [x] Game freezing on open: backend overloaded by player surge; restarted + upgraded to X-Large
- [x] Ban system tested (temp ban + lift); awaiting publish approval
