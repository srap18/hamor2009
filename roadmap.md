# Original fishing game import

## Online accounts and secure administration
- [ ] Fix overlapping ocean ships and verify layout after refresh and island visits.
- [ ] Repair secure task claims and tier progression; audit sibling actions and test supported gameplay regressions, documenting unavailable services.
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

Online accounts and authoritative personal game persistence are connected. Real-player island visits, ship attacks, crew assignment and repairs now use authoritative transactions with periodic refresh, not real-time multiplayer. Monster encounters are personal, not shared tribe battles. Chat, tribe services, real payments, and other unsupported former service actions remain unavailable. Crew assignment and sailor timing were verified; not every legacy crew effect has been implemented or verified server-side. The original compatibility interface remains isolated from former services. Security linter notes are intentional: the server-only catalog has no client policy; the self-scoped role reader is accessible for authorization checks, not mutations. No absolute anti-hacking guarantee is made.