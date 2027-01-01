
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase environment variables.");
  }

  if (!key.startsWith("sb_publishable_")) {
    throw new Error("A Supabase publishable key is required.");
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },

      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        supabaseResponse = NextResponse.next({
          request,
        });

        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });

        if (headers) {
          new Headers(headers).forEach((value, name) => {
            supabaseResponse.headers.set(name, value);
          });
        }
      },
    },
  });

  // Validate authentication and refresh expired tokens.
  await supabase.auth.getClaims();

  // Prevent shared caching of authentication responses.
  supabaseResponse.headers.set(
    "Cache-Control",
    "private, no-store, max-age=0"
  );

  return supabaseResponse;
}
