import { hasPermission, PERMISSIONS, type Permission } from "@/lib/authz/permissions";
import { msg } from "@/lib/i18n/ui-text";

/** A control Denny can point at. The control carries the same value in its `data-denny` attribute. */
export type DennyTarget = "add-patient" | "new-appointment" | "new-invoice" | "add-doctor" | "add-staff" | "report-dates";

export interface GuideStep {
  text: string;
  /** Adds a "Show me" button that opens this page and, with `target`, points at the control. */
  href?: string;
  target?: DennyTarget;
}

export interface Guide {
  id: string;
  title: string;
  /** Everything the person needs to finish the whole guide; without it the guide isn't offered. */
  permissions: Permission[];
  steps: GuideStep[];
}

/**
 * Denny's step-by-step guides. The quoted names must match the labels on
 * screen in both languages, so when a button is renamed, update its step.
 * Denny's own Arabic is everyday Egyptian, unlike the formal Arabic of the
 * rest of the app; only the quoted button names stay as they are on screen.
 */
export const GUIDES: Guide[] = [
  {
    id: "add-patient",
    title: msg("Add a patient"),
    permissions: [PERMISSIONS.PATIENTS_VIEW, PERMISSIONS.PATIENTS_CREATE],
    steps: [
      { text: msg("Open Patients and press “Add Patient”."), href: "/patients", target: "add-patient" },
      { text: msg("Enter the first and last name. Everything else can wait, but the phone number is needed for WhatsApp reminders.") },
      { text: msg("Add any allergies, medications or conditions, so the doctor sees them before treatment.") },
      { text: msg("Press “Create patient”. Their file opens, ready for appointments, treatment and invoices.") },
    ],
  },
  {
    id: "book-appointment",
    title: msg("Book an appointment"),
    permissions: [PERMISSIONS.APPOINTMENTS_VIEW, PERMISSIONS.APPOINTMENTS_CREATE],
    steps: [
      { text: msg("Open Appointments and press “New Appointment”."), href: "/appointments", target: "new-appointment" },
      { text: msg("Choose the patient, the doctor and the visit type. The patient must already have a file.") },
      { text: msg("Set the date, time and duration, then press “Create appointment”.") },
      { text: msg("When it's time to remind patients, open WhatsApp reminders."), href: "/appointments/reminders" },
    ],
  },
  {
    id: "create-invoice",
    title: msg("Create an invoice"),
    permissions: [PERMISSIONS.BILLING_VIEW, PERMISSIONS.BILLING_EDIT],
    steps: [
      { text: msg("Open Billing and press “New Invoice”."), href: "/billing", target: "new-invoice" },
      { text: msg("Choose the patient, then press “Add item” for each treatment. Check the quantity and price.") },
      { text: msg("Press “Create invoice”. It's saved as a draft you can still edit.") },
      { text: msg("On the invoice page, press “Issue” to make it final, then “Record Payment” when the patient pays.") },
    ],
  },
  {
    id: "add-doctor",
    title: msg("Add a doctor"),
    permissions: [PERMISSIONS.SETTINGS_MANAGE],
    steps: [
      { text: msg("Open Doctors and press “Add Doctor”."), href: "/settings/doctors", target: "add-doctor" },
      { text: msg("Enter the doctor's name and specialty, then press “Add doctor”. Their profile opens.") },
      { text: msg("If the doctor will use Dentra, press “Enable access” on their profile.") },
      { text: msg("Set their working hours, so appointments can be booked at the right times."), href: "/appointments/doctor-schedule" },
    ],
  },
  {
    id: "staff-roles",
    title: msg("Add staff and choose what they can see"),
    permissions: [PERMISSIONS.SETTINGS_MANAGE],
    steps: [
      { text: msg("Open Staff and press “Add Staff”."), href: "/settings/staff", target: "add-staff" },
      { text: msg("Enter their name and email, then choose a role. The role decides which pages they can open.") },
      { text: msg("Press “Add staff member”. A temporary password appears: give it to them so they can sign in.") },
      { text: msg("You can change someone's role or deactivate them later from the same list.") },
    ],
  },
  {
    id: "new-branch",
    title: msg("Open another branch"),
    permissions: [PERMISSIONS.SETTINGS_MANAGE],
    steps: [
      { text: msg("Open the new branch page and write the branch's name."), href: "/settings/branches/new" },
      { text: msg("Choose who works in it. Each person sees only their own branch, and you see them all.") },
      { text: msg("The branch doesn't need an account. Everyone signs in on the same page with their own email.") },
    ],
  },
  {
    id: "month-end",
    title: msg("Month-end report"),
    permissions: [PERMISSIONS.REPORTS_VIEW, PERMISSIONS.BILLING_VIEW],
    steps: [
      { text: msg("Reports opens with this month's figures at the top."), href: "/reports" },
      { text: msg("In the Revenue report, set “From” and “To” to the first and last day of the month."), href: "/reports/revenue", target: "report-dates" },
      { text: msg("Compare the payments with the money you have in Cash Reconciliation."), href: "/reports/cash-reconciliation" },
      { text: msg("See who still owes money in the invoices list."), href: "/billing/invoices" },
    ],
  },
];

/** Only the guides this person can finish: a receptionist isn't shown how to add a doctor. */
export function guidesFor(permissions: readonly string[]): Guide[] {
  return GUIDES.filter((guide) => hasPermission(permissions, guide.permissions));
}

/** Digits only, for a wa.me link; null (button hidden) unless it's a full international number. */
export function supportWhatsAppNumber(raw: string | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "").replace(/^00/, "");
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

/** Arabic counts change the noun (ميعاد / ميعادين / مواعيد), so each form is its own sentence. */
export function todayLine(count: number): string {
  if (count <= 0) return msg("No appointments on today's schedule.");
  if (count === 1) return msg("You have one appointment on today's schedule.");
  if (count === 2) return msg("You have two appointments on today's schedule.");
  const lastTwo = count % 100;
  return lastTwo >= 3 && lastTwo <= 10
    ? msg("You have {count} appointments on today's schedule.")
    : msg("There are {count} appointments on today's schedule.");
}
