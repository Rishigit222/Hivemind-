# Hivemind live screenshot rounds

Requires the reviewed existing schema and `20270102000100_room_rpcs.sql`. Apply `20270102000200_private_rounds.sql` once through the Supabase SQL Editor as a single query. The migration is transactional and rejects an unexpected existing storage policy or bucket. It does not modify the existing `submit_answer` RPC, room tables, answer policies, or auth settings.

## Install and smoke test

1. Extract the archive into the project root. Preserve `.env.local` and all credentials. Back up uncommitted duo files first.
2. Open the new migration in Notepad and copy the entire file into Supabase SQL Editor. The final SELECT should show `hivemind-rounds`, `is_public=false`, file size limit 5242880, and PNG/JPEG/WebP MIME types. Do not continue after a SQL error.
3. Stop Next dev; run `npm run lint`, `npm run build`, `npx tsc --noEmit`, then `npm run dev`.
4. In both authenticated browsers, open `/duo` and click Resume last room (or create/join a new room). The host selects Use built-in practice map and publishes a round. The other player sees the same image on the next poll. Choose two different map points, actions, and one-line reasons. After Player A submits, Player B's screen must show no answer from A. After B submits, both should see the same two decisions and alignment score. Refresh and resume the room to verify persistence. Start a second round.
5. Use a third authenticated browser not in this room to confirm it cannot join the full room. Before reveal, independently verify RLS with the browser publishable key and authenticated session, without copying JWTs or exposing secrets. Test that unauthorized screenshot downloads and upload reservations are rejected and that direct table writes remain blocked. Do not consider production security verified until these checks pass.

## Limits

5 MiB per screenshot; 30 published rounds per room; one unfinished upload reservation and one unrevealed round at a time. Host can resume a failed upload but cannot replace or cancel a completed upload in this version. Published images are immutable through browser storage access. Images are fetched with the user's authenticated storage client, not public URLs. Membership is not online presence. Visible tabs refresh every three seconds. The built-in map is an original abstract training illustration, not an official League of Legends map. A heuristic alignment score weights action agreement 60% and normalized map proximity 40%; it does not judge strategic correctness. Shared playbook, recall, draft, retention cleanup and comprehensive authorization/concurrency tests are not part of this update.

## Verification

Source syntax and archive integrity checked locally by the assistant; real Postgres/Supabase execution, Next.js build and two-player browser flow require verification on the user's machine. Do not run the older duo_workspace_v1.review.sql proposal alongside this migration.
