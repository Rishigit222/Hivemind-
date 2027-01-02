import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LandingShell from "@/components/landing/landing-shell";
import DuoWorkspace from "@/components/duo/duo-workspace";
import styles from "@/components/duo/duo.module.css";

export const dynamic = "force-dynamic";
export default async function DuoPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth");
  return (
    <LandingShell signedIn workspace>
      <div className={styles.shell} style={{ paddingTop: 0 }}>
        <div className={styles.container}>
          <div className={styles.row}><p className={styles.kicker}>TWO MINDS / ONE SHARED OBJECTIVE</p><Link className={styles.accountLink} href="/auth">{user.is_anonymous ? "Guest account" : "My account"}</Link></div>
          <h1>Live duo rooms.</h1>
          <p className={styles.muted}>Create a room, invite your teammate, and train together with private screenshot rounds.</p>
          <DuoWorkspace key={user.id} userId={user.id} />
        </div>
      </div>
    </LandingShell>
  );
}
