# Day 7: staging acceptance and submission checklist

## Security acceptance (not yet run)
Use actual publishable-key authenticated sessions A (host), B (teammate), C (outsider), and an unauthenticated client. Never verify access control using a service-role key. Run against isolated staging fixtures.

| Test | Expected outcome |
|---|---|
| Unauthenticated room create/join/read | Denied |
| A creates a room | Exactly one room and slot 1 |
| B joins with correct invitation | Slot 2; repeated join idempotent |
| C joins same full room | Denied; no third membership |
| Two simultaneous joins for empty slot | Exactly one succeeds |
| C tries room state and direct table reads | Denied / no rows |
| Browser tries direct insert/update/delete of room/member/round | Denied under reviewed grants; legitimate RPCs still work |
| A tries upload before B joins | Denied |
| B/C upload to A's room | Denied |
| Invalid paths, oversized files, disallowed MIME | Rejected by staging policies/bucket |
| C requests screenshot by path (download/list/sign URL) | Denied |
| A/B download attached screenshot | Allowed |
| A/B try overwrite/delete attached screenshot | Denied |
| A opens round, tries another before reveal | Second open denied |
| A submits and B has not submitted | No partner action/reason/coordinates through REST, RPC or UI |
| B submits second | Both can see exactly two answers; reveal timestamp set once |
| Duplicate submit by A/B | Rejected, original answer unchanged |
| Direct answer insert/update/delete or force reveal | Denied |
| C attempts submit and revealed-answer read | Denied |
| Concurrent submissions | Exactly two distinct answers, one correct reveal, no deadlock/partial state |
| Refresh/reconnect during waiting or revealed state | Own membership and actual state recover |
| Invalid/expired guest CAPTCHA | New sign-in rejected; legitimate CAPTCHA succeeds |
| Guests on separate devices, mobile and desktop | Same room and screenshot; no horizontal overflow |
| Browser logs/network | No secret key, service-role key or unnecessary private data |

Also inspect authorization grants, function owners, storage policy composition, bucket size/MIME, server validation and quota/retention controls. Clean staging test records and orphaned files by verified IDs; do not delete arbitrary user data. Confirm previous Day 1 security tests still pass after any grant change.

## Suggested demo script (not recorded)
- 0:00–0:15 — Explain Hivemind: two minds, one battlefield. A team cannot improve decision alignment it cannot see.
- 0:15–0:30 — Enter the landing page, show the day/night switch, then open a verified live duo room. If live setup is unavailable, explicitly demonstrate the local training lab instead.
- 0:30–1:05 — Two different guest sessions join and inspect the same screenshot. A commits a map marker, action and one-line reason. Show that B cannot see A's answer. B submits.
- 1:05–1:30 — Reveal both answers and the map markers. Explain the score measures agreement, not correctness.
- 1:30–1:55 — Show saving a takeaway and recall practice. Label local storage accurately unless shared persistence has been implemented and verified.
- 1:55–2:10 — Show the manual draft board and explain how team strategy training can expand.
- 2:10–2:30 — Explain privacy, architecture and future work. Show repository and deployed link only if they are actually ready.

## Release gates
- Full lint, typecheck and production build from the real repository; actual device testing and the security matrix.
- Final production environment, CAPTCHA configuration and hostname; no credentials in Git; private bucket and storage controls.
- Complete README, MIT LICENSE if chosen, metadata/favicon, architecture and setup instructions; credits and licensing for assets.
- Verified public deployed URL, source repository access and any other items explicitly required by the hackathon's current official rules; confirm eligibility, deadline, category and submission requirements separately.
- Record an accurate demo with actual functioning features. Do not present the local practice simulation as a live private multiplayer session.
