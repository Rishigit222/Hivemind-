# Hivemind: Days 2-7 parallel implementation pack

## Status and scope
This is an additive package, not a deployment, database migration, or verified GitHub commit. The Day 1 Convergence landing page and authentication are intentionally untouched. The live repository and exact Day 1 migrations could not be reopened during this work. The database proposal uses the previously observed table/column/RPC contract and must be reviewed against actual SQL before applying. No secret keys or user data are included.

**Working independent features:** local two-turn practice, four fictional macro scenarios, original schematic field, local screenshot preview and size/type/decoding checks, normalized coordinates, action and one-line reason, interface-only handoff, reveal and comparison, local playbook search/delete/export, recall from saved notes, manual five-role-per-side draft and ten bans, duplicate detection, JSON export, day/night styling. No real multiplayer secrecy or live game data in the lab. The local browser can inspect or alter practice state. Playbook and drafts are local browser storage, not shared team storage. The local screenshot is never persisted by the lab.

**Candidate authenticated features:** `/duo`, guest session gate, create/join/resume room, invitation UUID, two-slot membership, host screenshot upload, private bucket design, polling readiness/round state, existing `submit_answer` integration, reveal fetch only after server reveal, comparison and retry UI. No existing answer policy or submission RPC is replaced. Candidate code is not tested against a real Supabase project or full Next.js installation. Do not expose `/duo` to production until the security matrix passes. The database SQL is under `supabase/proposals`, NOT `supabase/migrations`.

## Install (Windows CMD)
1. Save `hivemind-days2-7.zip` to Downloads. Stop any running development process if needed.
2. From the Hivemind root, inspect the file list before extraction. All archive paths are additive; if a path already exists in your project, back it up or reconcile it before extracting.

```cmd
cd /d "%USERPROFILE%\Projects\hivemind"
tar -tf "%USERPROFILE%\Downloads\hivemind-days2-7.zip"
tar -xf "%USERPROFILE%\Downloads\hivemind-days2-7.zip" -C .
node --test tests/hivemind-decision.test.mjs
node start-hivemind-lab.cjs
```

Open `http://localhost:4173/hivemind-lab/index.html`. This uses only Node and the browser, no npm install, database, CAPTCHA or Vercel. If port 4173 is occupied, use `node start-hivemind-lab.cjs 4174`. Keep that terminal open. With the existing Next.js app running, the lab is also reachable at `http://localhost:3000/hivemind-lab/index.html`. The standalone server does not provide live rooms.

3. When ready for full app checks, stop any Next.js dev server, then:

```cmd
npm run lint && npm run build && npx tsc --noEmit
```

The actual package.json, tsconfig, ESLint config and installed dependencies must be used. Do not claim the full app passes based on the standalone engine tests.

4. Integration after reviewing the exact current landing page: add links to `/hivemind-lab/index.html` and `/duo` with Next `Link`, keep the existing guest login and theme. No replacement to `page.tsx` or guest-button is shipped here. Consider keeping `/duo` behind a staging-only gate until validated.

## Scoring model (explicit design choice, not game truth)
A decision is `{x,y,action,reason}`; x and y are each in [0,1] relative to the actual screenshot. Let d = Euclidean distance between the normalized points / sqrt(2). The alignment score is `round(60 * actionMatch + 40 * (1-d))`. Identical actions and locations score 100; opposing corner points with different actions score 0. Location score is `round(100*(1-d))`. This is agreement, not probability of winning or decision quality. No LLM or Riot API is used. The weighting is provisional and may be tuned with actual player feedback. Local game scenarios and map are illustrative and not official game assets.

## Database integration sequence (staging only)
1. Obtain the actual migration files, grants, policies and submit_answer definition. The read-only SQL file `supabase/proposals/inspect_existing_contract.sql` returns schema metadata and definitions, not player rows. Run it in Supabase SQL Editor, not CMD. Check all required defaults/types, existing uniqueness constraints, possible status enums, and exact RPC signature/response. Check existing table and column grants and role inheritance. In particular confirm that `submit_answer` can still update rounds after browser table writes are revoked; it must enforce membership, one answer per player and atomic reveal itself. A SECURITY INVOKER implementation may need a different reviewed design. Verify that broad storage policies cannot expose the new bucket or allow overwrite/delete. Review existing room/round constraints; the proposed unique indexes may duplicate existing constraints and the CHECK may need adaptation. Do not weaken answer RLS.
2. Adapt `supabase/proposals/duo_workspace_v1.review.sql` to the inspected schema. Use a staging project or database branch. Review grants and data retention, and choose a migration filename only after approval. Test with actual authenticated users and a third outsider. Do not use a service-role key to test RLS.
3. Verify upload with private authenticated blob download, not public URLs. MIME metadata alone is not content validation; add operational controls for untrusted uploads, abuse, quotas, orphan cleanup and retention before a public release. Browser-side image decoding/25MP limit is not a server-side guarantee. Existing guest identities work without changing CAPTCHA; new guests depend on the final auth configuration.
4. Test the full flow using two distinct persistent browser profiles plus an outsider. The invitation is a full random UUID, a bearer invitation for the vacant second slot; don't publish it. Membership count is not live online presence. No shared playbook, team roster or multi-room history exists yet; latest round only. On production, add explicit room closing, invitation expiry/revocation, room and storage quotas, and shared access controls as appropriate.
5. Commit only reviewed changes; use `git status --short`, targeted `git add`, `git diff --cached --name-only`, `git diff --cached --check`, `git --no-pager diff --cached`, then commit and push only after review. Never stage `.env.local`, access tokens, screenshots containing private data, or a service-role key.

## Tests performed in preparation
- Pure TypeScript decision engine compiled with strict mode and ES2022 target.
- 19 Node tests passed: geometry, validation, scoring boundaries/symmetry, image type/size, playbook, recall, draft and unique scenario IDs.
- TS/TSX syntax checked with TypeScript transpilation; this is NOT a dependency-aware Next.js typecheck.
- Desktop (1440px) and mobile (390px) Chromium self-contained browser fixture passed: two-turn handoff (no first answer in visible DOM), reveal, playbook search/safe literal rendering, recall, duplicate detection, storage rehydration using a simulated storage adapter, theme switch, local screenshot load/reset, no horizontal overflow, no uncaught script errors. Browser policy prevented direct localhost/file navigation here; actual hosted navigation, native storage persistence and real export download were not verified in a browser. The fixture inlined the same assets; it is not a real multiplayer security test.
- No production build, live RPC, RLS, private bucket, CAPTCHA, cross-device, concurrency or deployment verification performed in this package.

## Day-by-day deliverables and remaining work
| Day | Prepared | Not finished |
|---|---|---|
| 1 | Existing user-confirmed foundation and landing | CAPTCHA setup/enforcement, documentation and Vercel verification |
| 2 | Local screenshot tools; candidate room/invitation/upload/state code | Actual schema reconciliation; staged migration; room/storage security, quotas, lifecycle and integration |
| 3 | Local decision workflow, validation and UI; candidate submit RPC wiring | Actual API authorization, duplicate/direct-write/concurrency tests, reconnect behavior |
| 4 | Local score, two markers and comparison; candidate server-reveal read | Real two-browser reveal and edge-case verification; durable round history |
| 5 | Local playbook, saved takeaways, recall questions | Shared team persistence, RLS, permissions, progress tracking |
| 6 | Manual draft, duplicates, responsive lab and theme | Shared draft/team support, performance/security hardening and device testing |
| 7 | Automated engine tests, browser fixture, fictional sample exercise, demo script and test checklist | Production build and integration test suite, deployment, recorded demo, hackathon submission and rules verification |

## References for staging review
- https://supabase.com/docs/guides/database/functions
- https://supabase.com/docs/guides/storage/security/access-control
- https://supabase.com/docs/guides/storage/buckets/fundamentals
- https://supabase.com/docs/guides/storage/serving/downloads
