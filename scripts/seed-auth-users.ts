/**
 * Creates a demo clinic plus one demo staff account per role, using the
 * Supabase Admin API (secret key). Raw SQL can't create auth.users
 * safely on a hosted project, so this is the standard way to seed staff
 * logins for local testing. Never run this against a production project.
 *
 * Usage: npm run seed
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SECRET_KEY) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local",
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_CLINIC = {
  name: "Dentra Demo Clinic",
  slug: "dentra-demo",
  timezone: "Africa/Cairo",
};

const DEMO_STAFF = [
  { email: "admin@dentra.demo", full_name: "Amira Hassan", role: "admin" as const },
  { email: "doctor@dentra.demo", full_name: "Dr. Karim Youssef", role: "doctor" as const },
  { email: "reception@dentra.demo", full_name: "Mona Adel", role: "reception" as const },
];

// Never hard-code this: the repository is public, so a committed password
// is a working login for anyone who reads it. Pass it per run instead.
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "";

if (DEMO_PASSWORD.length < 12) {
  console.error(
    "Set SEED_DEMO_PASSWORD (at least 12 characters) in .env.local or the environment before seeding.",
  );
  process.exit(1);
}

async function main() {
  const { data: clinic, error: clinicError } = await supabase
    .from("clinics")
    .upsert(DEMO_CLINIC, { onConflict: "slug" })
    .select()
    .single();

  if (clinicError || !clinic) {
    throw new Error(`Failed to create demo clinic: ${clinicError?.message}`);
  }

  console.log(`Demo clinic ready: ${clinic.name} (${clinic.id})`);

  for (const staff of DEMO_STAFF) {
    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email: staff.email,
      password: DEMO_PASSWORD,
      email_confirm: true,
    });

    if (createError && !createError.message.includes("already been registered")) {
      throw new Error(`Failed to create ${staff.email}: ${createError.message}`);
    }

    const userId =
      created?.user?.id ??
      (await supabase.auth.admin.listUsers()).data.users.find((u) => u.email === staff.email)?.id;

    if (!userId) {
      throw new Error(`Could not resolve user id for ${staff.email}`);
    }

    const { error: profileError } = await supabase.from("staff_profiles").upsert(
      {
        id: userId,
        clinic_id: clinic.id,
        full_name: staff.full_name,
        role: staff.role,
      },
      { onConflict: "id" },
    );

    if (profileError) {
      throw new Error(`Failed to upsert staff_profiles for ${staff.email}: ${profileError.message}`);
    }

    console.log(`  - ${staff.role.padEnd(10)} ${staff.email}`);
  }

  console.log("\nSeeding complete. Sign in at /login with any of the accounts above and SEED_DEMO_PASSWORD.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
