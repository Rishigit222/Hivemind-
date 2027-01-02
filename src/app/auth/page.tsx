import LandingShell from "@/components/landing/landing-shell";
import AccessForm from "@/components/auth/access-form";
import styles from "@/components/auth/access.module.css";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Access | Hivemind" };

type Params = Promise<{ mode?: string | string[]; error?: string | string[] }>;

export default async function AccessPage({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  const mode = params.mode === "signup" || params.mode === "guest" || params.mode === "forgot" ? params.mode : "signin";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const identity = user ? { anonymous: Boolean(user.is_anonymous), email: user.email ?? null } : null;
  return (
    <LandingShell signedIn={Boolean(user)} workspace>
      <div className={styles.page}>
        <div className={styles.intro}>
          <p className={styles.kicker}>YOUR NEXT MOVE / HIVEMIND</p>
          <h1>One shared field.<br/><em>Your own perspective.</em></h1>
          <p>Join a private duo room with a guest identity, or sign in with an email account you can return to.</p>
        </div>
        <AccessForm key={mode} mode={mode} identity={identity} callbackError={params.error === "confirmation"} />
      </div>
    </LandingShell>
  );
}
