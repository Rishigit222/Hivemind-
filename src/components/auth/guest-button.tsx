
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type GuestButtonProps = {
  userId: string | null;
};

export default function GuestButton({
  userId,
}: GuestButtonProps) {
  const router = useRouter();
  const busy = useRef(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGuestLogin() {
    if (busy.current || userId) return;

    busy.current = true;
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();

      const { data: existing } =
        await supabase.auth.getSession();

      if (existing.session) {
        const { data, error } =
          await supabase.auth.getUser();

        if (error || !data.user) {
          throw new Error(
            "Unable to verify your existing session."
          );
        }

        router.refresh();
        return;
      }

      const { data, error } =
        await supabase.auth.signInAnonymously();

      if (error) throw error;

      if (!data.user || !data.session) {
        throw new Error("Guest session was not created.");
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create guest session."
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  async function handleSignOut() {
    if (busy.current) return;

    const confirmed = window.confirm(
      "Signing out may permanently remove access to your guest identity. Continue?"
    );

    if (!confirmed) return;

    busy.current = true;
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signOut({
        scope: "local",
      });

      if (error) throw error;

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign out."
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      {userId ? (
        <>
          <div className="w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5">
            <p className="font-semibold text-emerald-400">
              Guest session active
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Your secure player identity:
            </p>

            <p className="mt-2 break-all font-mono text-xs text-slate-200">
              {userId}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={loading}
            className="rounded-lg border border-slate-700 px-6 py-3 text-sm text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? "Please wait..." : "Sign out"}
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={handleGuestLogin}
            disabled={loading}
            className="w-full rounded-xl bg-emerald-400 px-8 py-4 font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? "Creating guest session..."
              : "Continue as Guest"}
          </button>

          <p className="text-sm text-slate-500">
            No signup. No password.
          </p>
        </>
      )}

      {error && (
        <p
          role="alert"
          className="w-full rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400"
        >
          {error}
        </p>
      )}
    </div>
  );
}

