
import GuestButton from "@/components/auth/guest-button";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#090d14] px-6 py-20 text-white">
      <div className="pointer-events-none absolute left-1/2 top-0 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]" />

      <section className="relative z-10 flex w-full max-w-3xl flex-col items-center text-center">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-400/50 bg-emerald-400/10 text-2xl font-black text-emerald-400">
            H
          </div>

          <span className="text-2xl font-black tracking-[0.2em]">
            HIVEMIND
          </span>
        </div>

        <p className="mb-5 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-400">
          The Duo Decision Lab
        </p>

        <h1 className="text-5xl font-black leading-tight tracking-tight sm:text-7xl">
          Two minds.
          <br />
          <span className="text-emerald-400">
            One winning call.
          </span>
        </h1>

        <p className="mb-10 mt-6 max-w-xl text-lg leading-relaxed text-slate-400">
          Think independently. Compare your macro decisions.
          Build better team instincts.
        </p>

        <GuestButton userId={user?.id ?? null} />

        <p className="mt-16 text-xs uppercase tracking-widest text-slate-600">
          Built for Cloud9 x JetBrains: Sky&apos;s The Limit
        </p>
      </section>
    </main>
  );
}
