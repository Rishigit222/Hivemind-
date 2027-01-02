# Hivemind release gates

This checklist does not mark any unobserved checks as passed. Use dedicated test identities, rooms and a non-sensitive screenshot. Keep existing guest profiles open. Never copy access tokens into chat or disable browser self-XSS protections.

## 1. Build and repository

- Stop the running dev/start process, then run the decision and draft unit tests, ESLint, the production build and TypeScript checks in the README.
- The four existing auth navigation warnings are known; full-page navigation is deliberate for fresh server cookies. Treat any error as blocking.
- Verify `.env.local` is ignored and no environment files other than `.env.example`, service-role keys, private tokens, or temporary dev endpoints are tracked or staged. Review the staged content before committing; use explicit paths and never force push.
- Keep only reviewed migrations; do not apply proposal SQL or rerun installed migrations. Confirm the local project has the latest feature packages.

## 2. Database audit and functional authorization checks

Run `supabase/tests/release_audit.sql` in Supabase SQL Editor. It is read-only and checks expected table/RPC permissions, RLS flags, policy inventory and bucket configuration. A PASS is a configuration check, not an exploit test. Send any FAIL rows for review. It does not expose player records or secrets.

Test with three separate browser profiles A, B and C, using the normal authenticated session and publishable client only. C must not be a member of A/B's room. Keep guest sessions intact.

- A creates a room; B joins; C cannot join the full room or retrieve its state.
- A uploads a real non-sensitive PNG/JPEG/WebP screenshot. B must see it after publication. C must be denied even with a known object path. B and C cannot reserve or publish a round as the host.
- A locks a decision. B must not see the position/action/reason. Verify the same restriction through a direct authenticated answers API query, not just the UI. A must not be able to submit twice or directly modify a locked answer.
- B locks a decision; both see the same results and reveal timestamp. Try a concurrent submission in another new round. C must remain excluded after reveal. Refresh and resume to confirm persistence.
- A and B save individual playbook notes after reveal; updating one must not overwrite the other. Unrevealed or unrelated rounds cannot be saved. C cannot read or write the playbook.
- A saves a draft; B sees it. B and C must be denied a save via the API. C cannot read it. Duplicate picks/bans and stale revisions must be rejected by the backend.
- Verify email sign-in, registration/confirmation and password recovery in the same browser. Public registration requires custom SMTP; do not claim it works before testing an external address. Leave confirmation and CAPTCHA enforced.
- Test navigation, keyboard input, mobile layouts, sign-out, reload, error handling, theme and the real uploaded map. Repeated full-page server requests should not continue indefinitely at idle; inspect if they do.

Do not publicly release with an authorization failure. If complete direct API or concurrency tests are not possible today, disclose the limitation and keep access restricted until verified.

## 3. Deployment configuration

1. Push reviewed source to GitHub. Vercel: https://vercel.com/new, import `Rishigit222/Hivemind-`, choose Next.js and the repository root. Use the supported Node.js version matching your tested runtime and default Next.js build settings.
2. Set production environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. Do not upload `.env.local` or a private key. Avoid deploying to a public URL before authorization tests have passed. First Vercel deploy is production; restrict access where available until live checks finish.
3. Obtain the assigned stable domain (for example `your-project.vercel.app`); use the actual value, not the example. Add exactly that hostname without `https://` or a path to the existing Cloudflare widget. Keep `localhost` only if needed for continued local testing. Do not allow all `vercel.app` sites. Use a dedicated staging widget/project for future isolated tests.
4. In Supabase Auth URL Configuration set Site URL to the full HTTPS production origin. Add exact production redirects `/auth/callback` and `/auth/callback?next=reset` to the allowlist; retain the local equivalents if still needed. If the email templates were customized, verify they preserve the intended redirect. Keep the existing matching Turnstile secret in Supabase. Configure custom SMTP and verify sender settings if email registration will be publicly offered.
5. Verify the deployment build, then repeat authentication (including a missing-CAPTCHA rejection), the two-player gameplay, outsider access, playbook and draft checks on the actual HTTPS domain. Redeploy after any Vercel environment change. Do not put a server secret into a public environment variable.

Official configuration references:
- https://vercel.com/docs/git
- https://vercel.com/docs/environment-variables
- https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/
- https://supabase.com/docs/guides/auth/auth-captcha
- https://supabase.com/docs/guides/auth/redirect-urls
- https://supabase.com/docs/guides/auth/auth-smtp

## 4. Demo and submission

Suggested demo sequence: show the landing page, start a guest session, invite a second player, publish a scenario, submit different calls, demonstrate the blind state and reveal, save a shared lesson, answer a recall question and show the shared draft board. Record the actual running product, not a mockup. Do not expose invitations, account emails, auth tokens or dashboard credentials in the recording. Link the live site and repository only after verification. Check the actual event portal for current deadline, required video format, licensing and submission fields. Do not assume eligibility or claim submission success until the organizer confirms it.
