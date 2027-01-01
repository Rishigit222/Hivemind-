
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase environment variables.");
  }

  if (!key.startsWith("sb_publishable_")) {
    throw new Error("A Supabase publishable key is required.");
  }

  return createBrowserClient(url, key);
}
