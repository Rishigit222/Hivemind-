import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const reset = request.nextUrl.searchParams.get("next") === "reset";
  let target = "/auth?error=confirmation";
  if (code) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.session) target = reset ? "/auth/reset" : "/duo";
    } catch { /* Do not expose auth codes or provider errors in the redirect. */ }
  }
  // Only fixed local paths are permitted, never a user-supplied redirect URL.
  return NextResponse.redirect(new URL(target, request.url), { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
