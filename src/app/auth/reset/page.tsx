import { redirect } from "next/navigation";
import LandingShell from "@/components/landing/landing-shell";
import ResetForm from "@/components/auth/reset-form";
import styles from "@/components/auth/access.module.css";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export default async function ResetPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.is_anonymous) redirect("/auth?mode=forgot");
  return <LandingShell signedIn workspace><div className={styles.page}><div className={styles.intro}><p className={styles.kicker}>ACCOUNT SECURITY</p><h1>Choose a new password.</h1><p>Set a new password for your current verified email account.</p></div><ResetForm userId={user.id} /></div></LandingShell>;
}
