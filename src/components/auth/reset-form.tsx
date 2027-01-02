"use client";
import Link from "next/link";
import { useState, useRef, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "./access.module.css";
export default function ResetForm({ userId }: { userId: string }) {
  const [password,setPassword] = useState("");
  const [confirm,setConfirm] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const gate = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (gate.current) return;
    if (password !== confirm) { setError("Passwords do not match."); return; }
    gate.current = true; setBusy(true); setError("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.getUser();
      if (error || data.user?.id !== userId || data.user.is_anonymous) throw new Error("Your account changed. Request a new reset link.");
      const result = await supabase.auth.updateUser({ password });
      if (result.error) throw result.error;
      const signedOut = await supabase.auth.signOut({ scope: "local" });
      if (signedOut.error) throw new Error("Password updated, but sign-out failed. Open your account page and sign out before signing in again.");
      window.location.assign("/auth?mode=signin");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update password."); }
    finally { gate.current = false; setBusy(false); }
  }
  return <section className={styles.card}><h2>New password</h2><form className={styles.form} onSubmit={submit}><label htmlFor="new-password">New password<input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy} /></label><label htmlFor="confirm-password">Confirm password<input id="confirm-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirm} onChange={e=>setConfirm(e.target.value)} disabled={busy} /></label><button type="submit" className={styles.primary} disabled={busy}>{busy ? "Updating..." : "Update password"}</button></form>{error && <p role="alert" className={styles.error}>{error}</p>}<Link className={styles.back} href="/auth">Return to account</Link></section>;
}
