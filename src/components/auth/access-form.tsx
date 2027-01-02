"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { createClient } from "@/lib/supabase/client";
import styles from "./access.module.css";

type Mode = "guest" | "signin" | "signup" | "forgot";
type Identity = { anonymous: boolean; email: string | null };
const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
const localWithoutCaptcha = process.env.NODE_ENV === "development" && !siteKey;
const titles = { guest: "Continue as a guest", signin: "Welcome back", signup: "Create your account", forgot: "Reset your password" };

function authError(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    if (error.code === "invalid_credentials") return "Email or password is incorrect.";
    if (error.code === "email_address_not_authorized") return "This address is not authorized by the project email service. For local testing, use your Supabase team email.";
    if (error.code === "email_not_confirmed") return "Confirm your email before signing in.";
    if (error.code === "captcha_failed") return "Security check failed. Complete a new check and retry.";
    if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") return "Too many requests. Please try again later.";
  }
  return error instanceof Error ? error.message : "Unable to complete the request. Please retry.";
}

export default function AccessForm({ mode, identity, callbackError }: { mode: Mode; identity: Identity | null; callbackError: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [challengeError, setChallengeError] = useState("");
  const [error, setError] = useState(callbackError ? "That confirmation link could not be completed. It may have expired or been opened in a different browser. Try signing in or request a new link." : "");
  const [notice, setNotice] = useState("");
  const gate = useRef(false);
  const token = useRef<string | null>(null);
  const widget = useRef<TurnstileInstance>(null);

  function invalidate() { token.current = null; setReady(false); }
  function resetChallenge() {
    invalidate();
    setChallengeError("");
    try { widget.current?.reset(); } catch { setChallengeError("Reload this page to restart the security check."); }
  }
  function challengeFailed() { invalidate(); setChallengeError("Security check unavailable. Retry or refresh the page."); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (gate.current || identity) return;
    gate.current = true;
    setBusy(true); setError(""); setNotice("");
    let attempted = false;
    try {
      const supabase = createClient();
      // A session may have appeared in another tab since this page loaded.
      const { data: existing, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (existing.session) {
        const { data, error: verifyError } = await supabase.auth.getUser();
        if (verifyError || !data.user) throw new Error("Session could not be verified. Refresh and retry.");
        window.location.assign("/auth");
        return;
      }
      const captchaToken = token.current ?? undefined;
      if (!localWithoutCaptcha && (!siteKey || !captchaToken)) throw new Error("Complete the security check before continuing.");
      attempted = true;
      invalidate();
      if (mode === "guest") {
        const { data, error } = await supabase.auth.signInAnonymously({ options: { captchaToken } });
        if (error) throw error;
        if (!data.session) throw new Error("Guest session was not created. Please retry.");
      } else if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken } });
        if (error) throw error;
        if (!data.session) throw new Error("Sign-in did not return a session. Please retry.");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { captchaToken, emailRedirectTo: `${window.location.origin}/auth/callback` } });
        if (error) throw error;
        if (!data.session) {
          setPassword("");
          setNotice("If registration is available for this email, check your inbox for a confirmation link. Open it in the browser you used to sign up, then sign in if needed.");
          return;
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { captchaToken, redirectTo: `${window.location.origin}/auth/callback?next=reset` });
        if (error) throw error;
        setNotice("If an account exists for this email, a password reset link will be sent. Open it in this browser.");
        return;
      }
      // A full navigation ensures the server receives the new session cookies.
      window.location.assign("/duo");
    } catch (err) { setError(authError(err)); }
    finally {
      if (attempted) resetChallenge();
      gate.current = false;
      setBusy(false);
    }
  }

  async function signOut() {
    if (gate.current || !identity) return;
    if (identity.anonymous && !window.confirm("Signing out of a guest account can permanently remove your access to its rooms. Guest history is not transferred to a new account. Continue?")) return;
    gate.current = true; setBusy(true); setError("");
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (error) throw error;
      window.location.assign("/auth?mode=signin");
    } catch (err) { setError(authError(err)); }
    finally { gate.current = false; setBusy(false); }
  }

  if (identity) return <section className={styles.card} aria-labelledby="active-session">
    <p className={styles.kicker}>SESSION ACTIVE</p>
    <h2 id="active-session">{identity.anonymous ? "Your guest identity is ready" : "You're signed in"}</h2>
    <p className={styles.muted}>{identity.anonymous ? "Continue with your existing guest identity to keep access to its rooms." : identity.email ?? "Your email account is active."}</p>
    <Link className={styles.primary} href="/duo">Open duo workspace <span aria-hidden="true">↗</span></Link>
    {identity.anonymous && <p className={styles.small}>Guest identities cannot normally be recovered after sign-out. Account conversion and guest history migration are not yet implemented.</p>}
    <button className={styles.secondary} type="button" disabled={busy} onClick={() => void signOut()}>{busy ? "Signing out..." : "Sign out / switch account"}</button>
    {error && <p className={styles.error} role="alert">{error}</p>}
  </section>;

  return <section className={styles.card} aria-labelledby="access-title">
    <nav className={styles.tabs} aria-label="Access options">
      <Link href="/auth?mode=signin" aria-current={mode === "signin" ? "page" : undefined}>Sign in</Link>
      <Link href="/auth?mode=signup" aria-current={mode === "signup" ? "page" : undefined}>Create account</Link>
      <Link href="/auth?mode=guest" aria-current={mode === "guest" ? "page" : undefined}>Guest</Link>
    </nav>
    <h2 id="access-title">{titles[mode]}</h2>
    <p className={styles.muted}>{mode === "guest" ? "No email or password required. Your rooms belong to this browser's guest identity." : mode === "forgot" ? "Enter the email associated with your account." : mode === "signup" ? "Create a permanent identity with an email and password." : "Return to your existing Hivemind account."}</p>
    <form onSubmit={submit} className={styles.form}>
      {mode !== "guest" && <label htmlFor="access-email">Email address<input id="access-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required disabled={busy} maxLength={254} placeholder="you@example.com" /></label>}
      {(mode === "signin" || mode === "signup") && <label htmlFor="access-password">Password<span className={styles.passwordField}><input id="access-password" type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === "signup" ? 8 : undefined} maxLength={128} disabled={busy} /><button type="button" disabled={busy} aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)}>{showPassword ? "Hide" : "Show"}</button></span>{mode === "signup" && <span className={styles.small}>Use at least 8 characters; your server may enforce stronger rules.</span>}</label>}
      {mode === "signin" && <Link className={styles.textLink} href="/auth?mode=forgot">Forgot password?</Link>}
      {siteKey ? <div className={styles.challenge}>
        <Turnstile ref={widget} siteKey={siteKey} options={{ theme: "auto", size: "compact", appearance: "interaction-only", refreshExpired: "auto" }} onSuccess={value => { token.current = value; setReady(true); setChallengeError(""); }} onExpire={invalidate} onError={challengeFailed} onTimeout={challengeFailed} onUnsupported={challengeFailed} />
        <p className={styles.small} role="status">{ready ? "Security check complete" : "Waiting for security check..."}</p>
        {challengeError && <><p className={styles.error} role="alert">{challengeError}</p><button type="button" className={styles.secondary} disabled={busy} onClick={resetChallenge}>Retry security check</button></>}
      </div> : <p className={styles.small} role={localWithoutCaptcha ? "status" : "alert"}>{localWithoutCaptcha ? "Local development: CAPTCHA site key is not configured. Supabase still controls whether authentication is allowed." : "Security check unavailable. Configure the public Turnstile site key before deploying."}</p>}
      <button className={styles.primary} type="submit" disabled={busy || (!localWithoutCaptcha && (!siteKey || !ready))}>{busy ? "Please wait..." : mode === "forgot" ? "Send reset link" : mode === "signup" ? "Create account" : mode === "signin" ? "Sign in" : "Continue as Guest"}</button>
    </form>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {mode === "forgot" ? <Link className={styles.textLink} href="/auth?mode=signin">Back to sign in</Link> : mode !== "guest" && <Link className={styles.secondary} href="/auth?mode=guest">Try as a guest instead</Link>}
    <Link className={styles.back} href="/">Return home</Link>
  </section>;
}
