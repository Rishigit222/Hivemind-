
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key || !key.startsWith("sb_publishable_")) {
  throw new Error("Invalid Supabase environment configuration.");
}

async function createGuest(name) {
  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } =
    await client.auth.signInAnonymously();

  if (error) {
    throw new Error(`${name}: ${error.message}`);
  }

  assert.ok(data.user);
  assert.ok(data.session);
  assert.equal(data.user.is_anonymous, true);

  console.log(`PASS: ${name} authenticated`);
  console.log(`UUID: ${data.user.id}`);

  return {
    client,
    id: data.user.id,
  };
}

const guests = [];

async function main() {
  console.log("\nHIVEMIND API SECURITY TEST\n");

  try {
    for (const name of ["Player A", "Player B", "Player C"]) {
      guests.push(await createGuest(name));
    }

    assert.equal(
      new Set(guests.map((guest) => guest.id)).size,
      3
    );

    console.log("\nPASS: All three identities are unique");

    for (const guest of guests) {
      const { data, error } = await guest.client
        .from("rooms")
        .select("id");

      if (error) throw error;

      assert.equal(data.length, 0);
    }

    console.log("PASS: New guests cannot read existing private rooms");
    console.log("\nALL INITIAL API TESTS PASSED");
  } finally {
    for (const guest of guests) {
      const { error } = await guest.client.auth.signOut({
        scope: "local",
      });

      if (error) {
        console.error("Test session sign-out failed:", error.message);
        process.exitCode = 1;
      }
    }
  }
}

main().catch((error) => {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
});

