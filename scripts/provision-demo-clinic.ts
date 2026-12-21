/**
 * Creates the public demo clinic behind the login page's "Try the demo"
 * button: a brand-new clinic with no link to any real one, a demo admin
 * account, two doctors, a handful of made-up patients and this week's
 * appointments. Everything in it is invented sample data.
 *
 * The demo admin's password is random and never printed or stored: the app
 * opens the account with a one-time server-side token instead (see
 * startDemo in src/lib/auth/actions.ts). The doctors' accounts are banned
 * logins on a reserved domain, so nobody can sign in as them.
 *
 * Safe to run twice: if the clinic already exists it changes nothing and
 * just prints the two ids again.
 *
 * Usage: npx tsx scripts/provision-demo-clinic.ts
 * Then set DENTRA_DEMO_USER_ID and DENTRA_DEMO_CLINIC_ID in the deployment.
 */
import { randomBytes } from "node:crypto";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
if (!SUPABASE_URL || !SECRET_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const db = createClient(SUPABASE_URL, SECRET_KEY, { auth: { autoRefreshToken: false, persistSession: false } });

const CLINIC = { name: "Dentra Demo Clinic", slug: "dentra-try", timezone: "Africa/Cairo" };
const ADMIN = { email: "visitor@demo.example.com", full_name: "Dentra Demo" };
const DOCTORS = [
  { email: "nour.salem@demo.example.com", full_name: "د. نور سالم", specialty: "تقويم الأسنان", color: "#0f766e" },
  { email: "yasser.fouad@demo.example.com", full_name: "د. ياسر فؤاد", specialty: "علاج الجذور", color: "#b45309" },
];
const PATIENTS: { full_name: string; gender: "male" | "female"; date_of_birth: string }[] = [
  { full_name: "مريم عادل", gender: "female", date_of_birth: "1994-03-12" },
  { full_name: "عمر حسني", gender: "male", date_of_birth: "1987-11-02" },
  { full_name: "سلمى إبراهيم", gender: "female", date_of_birth: "2001-06-25" },
  { full_name: "خالد منصور", gender: "male", date_of_birth: "1979-01-17" },
  { full_name: "نادين فاروق", gender: "female", date_of_birth: "1998-09-08" },
  { full_name: "يوسف شريف", gender: "male", date_of_birth: "2012-04-30" },
  { full_name: "هبة رمضان", gender: "female", date_of_birth: "1990-12-19" },
  { full_name: "طارق عبد الله", gender: "male", date_of_birth: "1983-07-03" },
];
/** Sample prices (EGP) given to the clinic's default visit types, in order. */
const SAMPLE_PRICES = [300, 500, 800, 1200, 400, 650, 950, 1500];

const randomPassword = () => randomBytes(32).toString("base64url");

/** A wall-clock time in Cairo on the day `dayOffset` days from today, as an ISO instant. */
function cairoTime(dayOffset: number, hour: number, minute: number): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  const [y, m, d] = today.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d + dayOffset, hour, minute));
  const asCairo = new Date(guess.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
  const asUtc = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() - (asCairo.getTime() - asUtc.getTime())).toISOString();
}

async function must<T>(label: string, run: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await run;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

/** Like must(), for results that have to be there. */
async function need<T>(label: string, run: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const data = await must(label, run);
  if (data == null) throw new Error(`${label}: nothing returned`);
  return data;
}

async function createLogin(email: string, banned: boolean): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: randomPassword(),
    email_confirm: true,
    ...(banned ? { ban_duration: "876000h" } : {}),
  });
  if (error || !data.user) throw new Error(`create ${email}: ${error?.message}`);
  return data.user.id;
}

async function main() {
  const existing = await must("look up clinic", db.from("clinics").select("id").eq("slug", CLINIC.slug).maybeSingle());
  const { count: patientCount } = existing
    ? await db.from("patients").select("id", { count: "exact", head: true }).eq("clinic_id", existing.id)
    : { count: 0 };
  if (existing && (patientCount ?? 0) === 0) {
    // An earlier run stopped after the accounts and prices; finish the sample data.
    const admin = await must(
      "look up demo admin",
      db.from("staff_profiles").select("id").eq("clinic_id", existing.id).eq("role", "admin").single(),
    );
    const doctors = await need(
      "look up doctors",
      db.from("staff_profiles").select("id").eq("clinic_id", existing.id).eq("role", "doctor").order("created_at"),
    );
    if (!admin || !doctors) throw new Error("The demo clinic has no admin or doctors.");
    await seedPatientsAndAppointments(existing.id, admin.id, doctors.map((d) => d.id));
    console.log("Demo clinic finished with sample data.");
    console.log(`DENTRA_DEMO_CLINIC_ID=${existing.id}\nDENTRA_DEMO_USER_ID=${admin.id}`);
    return;
  }
  if (existing) {
    const admin = await must(
      "look up demo admin",
      db.from("staff_profiles").select("id").eq("clinic_id", existing.id).eq("role", "admin").limit(1).maybeSingle(),
    );
    console.log("The demo clinic already exists; nothing changed.");
    console.log(`DENTRA_DEMO_CLINIC_ID=${existing.id}\nDENTRA_DEMO_USER_ID=${admin?.id ?? "(no admin found)"}`);
    return;
  }

  // The clinic's triggers add its default branch, chairs, visit types, price list and trial.
  const clinic = await need("create clinic", db.from("clinics").insert(CLINIC).select("id").single());
  const adminId = await createLogin(ADMIN.email, false);
  await need(
    "demo admin profile",
    db.from("staff_profiles").insert({ id: adminId, clinic_id: clinic.id, full_name: ADMIN.full_name, role: "admin" }),
  );

  const doctorIds: string[] = [];
  for (const doctor of DOCTORS) {
    const id = await createLogin(doctor.email, true);
    await need("doctor profile", db.from("staff_profiles").insert({ id, clinic_id: clinic.id, full_name: doctor.full_name, role: "doctor" }));
    await need(
      "doctor details",
      db.from("doctor_profiles").insert({ doctor_id: id, clinic_id: clinic.id, specialty: doctor.specialty, color: doctor.color }),
    );
    doctorIds.push(id);
  }

  const visitTypes = await need(
    "visit types",
    db.from("visit_types").select("id, default_duration_minutes").eq("clinic_id", clinic.id).order("created_at"),
  );
  const priceList = await need(
    "default price list",
    db.from("price_lists").select("id").eq("clinic_id", clinic.id).eq("is_default", true).single(),
  );
  await need(
    "prices",
    db.from("price_list_items").upsert(
      visitTypes.map((type, i) => ({
        clinic_id: clinic.id,
        price_list_id: priceList.id,
        visit_type_id: type.id,
        price: SAMPLE_PRICES[i % SAMPLE_PRICES.length],
      })),
      { onConflict: "price_list_id,visit_type_id" },
    ),
  );

  await seedPatientsAndAppointments(clinic.id, adminId, doctorIds);

  console.log("Demo clinic created with sample data.");
  console.log(`DENTRA_DEMO_CLINIC_ID=${clinic.id}\nDENTRA_DEMO_USER_ID=${adminId}`);
}

async function seedPatientsAndAppointments(clinicId: string, adminId: string, doctorIds: string[]) {
  const clinic = { id: clinicId };
  const visitTypes = await need(
    "visit types",
    db.from("visit_types").select("id, default_duration_minutes").eq("clinic_id", clinic.id).order("created_at"),
  );
  const patients = await need(
    "patients",
    db
      .from("patients")
      .insert(
        PATIENTS.map(({ full_name, ...rest }) => {
          // full_name is generated from first_name + last_name.
          const [first_name, ...last] = full_name.split(" ");
          return { ...rest, first_name, last_name: last.join(" "), clinic_id: clinic.id, created_by: adminId };
        }),
      )
      .select("id"),
  );

  const chairs = await need("chairs", db.from("chairs").select("id").eq("clinic_id", clinic.id).order("created_at"));
  // Today and the next two days; each doctor on their own chair, never overlapping.
  const slots = [
    [0, 10, 0], [0, 11, 0], [0, 12, 30], [0, 14, 0],
    [1, 10, 30], [1, 13, 0], [2, 11, 0], [2, 15, 0],
  ] as const;
  const appointments = slots.map(([day, hour, minute], i) => {
    const type = visitTypes[i % visitTypes.length];
    const doctorIndex = i % doctorIds.length;
    const start = cairoTime(day, hour, minute);
    const end = new Date(new Date(start).getTime() + type.default_duration_minutes * 60_000).toISOString();
    return {
      clinic_id: clinic.id,
      patient_id: patients[i % patients.length].id,
      doctor_id: doctorIds[doctorIndex],
      chair_id: chairs[doctorIndex % chairs.length]?.id ?? null,
      visit_type_id: type.id,
      scheduled_start: start,
      scheduled_end: end,
      status: i % 3 === 0 ? "confirmed" : "scheduled",
      created_by: adminId,
    };
  });
  await need("appointments", db.from("appointments").insert(appointments));

  await db.from("audit_log").insert({
    clinic_id: clinic.id,
    actor_id: adminId,
    action: "clinic.created",
    entity_type: "clinic",
    entity_id: clinic.id,
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
