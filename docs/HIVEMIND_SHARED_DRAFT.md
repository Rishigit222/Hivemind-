# Shared draft planner

Apply after the room, private-round and playbook migrations. Stop the dev or production server, back up changed workspace files, extract this ZIP into the project and apply `20270102000400_room_draft.sql` once in Supabase. It adds a private table and two authenticated RPCs only. No new packages or secrets. The workspace navigation now occupies normal layout space; the homepage retains its floating navigation and fixed landscape.

1. Run `node --test tests/hivemind-draft.test.mjs`, `npm run lint`, `npm run build`, `npx tsc --noEmit`, then `npm run start`.
2. Resume the existing room in both profiles. Open Shared champion draft. Player A chooses Edit draft, enters champions and notes, saves. Player B sees the saved revision within the next poll (5 seconds, visible tab). Refresh both profiles to verify persistence. Export saved JSON if useful.
3. Try an identical champion twice with case differences; save must be disabled. Verify server rejects duplicates, out-of-room reads/writes and Player B saves even via direct API. Verify a stale revision cannot overwrite a newer one. No SQL execution/live RPC tests performed in preparation.
4. Repeat private-round tests with a real uploaded screenshot and check partner answers with direct authenticated API before and after reveal. Check the playbook on both players and recall mode. Verify desktop/mobile nav no longer covers fields. Email registration/SMTP, secure recovery, production domain CAPTCHA, build, deployment and submission are separate release gates.

Limitations: manual free-text champion planning, standard unique-pick mode, no live champion list, patch awareness, scoring of team composition or turn-based pick order. Host is the sole writer. B is read-only. No presence claim. Draft data persists only within the room; no cross-room analytics. The existing four full-navigation lint warnings are not addressed in this update.
