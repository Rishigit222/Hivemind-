# Hivemind

**Think independently. Win together.**

Hivemind is a two-player League of Legends strategy-training workspace. Instead of copying a teammate's call, each player independently chooses a location, an action and a short reason. The decisions remain blind until both players have submitted. The pair then compares their thinking and turns revealed rounds into reusable strategy lessons.

## What you can do

- Create a guest identity or sign in with email; Cloudflare Turnstile protects authentication.
- Create a private duo room, invite one teammate and resume a saved room.
- Publish an original practice map or a PNG, JPEG or WebP screenshot (maximum 5 MiB).
- Select a location on the shared map, submit a macro action and explain why.
- Reveal both calls together; compare positions, reasoning and action agreement.
- Save room-specific playbook notes, review completed rounds and practise recall.
- Plan blue/red champion picks and bans together. The room host edits; the second player sees the saved revision.
- Switch between day and night themes.

Alignment is a heuristic, not an assessment of tactical correctness: 60% exact action agreement and 40% normalized map proximity. The practice map is an original illustration, not official game data. The draft board is a manual planning tool, not a live Riot API integration or AI coach.

## Architecture

| Layer | Technology |
| --- | --- |
| UI and server-rendered routes | Next.js App Router, React, TypeScript, CSS modules |
| Authentication | Supabase Auth, SSR cookie sessions, Cloudflare Turnstile |
| Data | PostgreSQL, row-level security, narrowly granted RPCs |
| Screenshot storage | Private Supabase Storage bucket |
| Hosting target | Vercel |

The browser uses only the Supabase publishable key. Table access and membership checks are enforced server-side; the existing `submit_answer` RPC serializes submissions on the round and controls reveal. The screenshot upload reservation binds a host to a specific private object path. Browser clients cannot directly write room, round or answer tables. Playbook and draft writes pass through restricted RPCs. These controls require the release verification described below; UI visibility alone does not prove authorization.

## Local development

Prerequisites: Node.js 22 or newer, npm, Git, a Supabase project and a Turnstile widget.

```cmd
npm ci
copy .env.example .env.local
notepad .env.local
```

Fill the three public values in `.env.local`. Do not overwrite an already configured file. Never put a Cloudflare secret, Supabase service-role key, SMTP password or GitHub token in a `NEXT_PUBLIC_` variable or commit credentials to Git.

Apply the migrations under `supabase/migrations/` in chronological order to a **new test project** after reviewing them. The current development database already has the migrations applied; do not run them again. Do not apply the older files in `supabase/proposals/`. Configure anonymous and email auth, allowed callback URLs, the Turnstile secret in Supabase and custom SMTP for unrestricted email delivery. See `docs/HIVEMIND_RELEASE.md`.

```cmd
npm run dev
```

Open http://localhost:3000. The authentication page is `/auth`; the protected workspace is `/duo`. Use separate browser profiles for two independent identities. Avoid signing out of guest accounts whose rooms you need to retain.

## Verification

```cmd
node --test tests/hivemind-decision.test.mjs tests/hivemind-draft.test.mjs
npm run lint
npm run build
npx tsc --noEmit
npm run start
```

The standalone decision test is for the local practice engine; it does not prove the live multiplayer security contract. Run the read-only `supabase/tests/release_audit.sql` and the authorization and browser checks in `docs/HIVEMIND_RELEASE.md` before public release. The older anonymous API test requires a valid CAPTCHA token once enforcement is enabled; do not disable protection to run it against production.

## Known limits and release gates

- Two members per room; at most 30 published rounds; one unfinished round/upload at a time.
- Guest history cannot currently be transferred to a permanent account. Signing out may permanently lose access to guest rooms.
- Room membership is not online presence. The visible workspace polls for updates.
- No live Riot data, automated tactical correctness assessment or cross-room learning analytics.
- Email confirmation/recovery and unrestricted registration require a configured mail service and verification.
- Full API-level pre-reveal authorization, outsider storage access, concurrent submissions and public deployment must be verified before claiming production readiness.

## Project status and attribution

Built for the Cloud9 x JetBrains Sky's The Limit hackathon concept. This is an independent project, not an official Riot Games, League of Legends, Cloud9 or JetBrains product. League of Legends and champion names belong to their respective owners. The original practice map and generated landscape are used as illustrative project assets.

Source code: MIT License (see `LICENSE`). Third-party assets and dependencies retain their own terms.
