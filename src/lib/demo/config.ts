import "server-only";

/**
 * The public demo clinic: a separate clinic, unrelated to any real one, that
 * anyone can open from the login page's "Try the demo" button without a
 * password. It's on only when both ids are set in the deployment's
 * environment (scripts/provision-demo-clinic.ts creates the clinic and
 * prints them).
 *
 * Inside it, anything that reaches past the clinic itself is refused: email
 * invitations, giving a doctor a real login, and subscription payments.
 */
export interface DemoConfig {
  userId: string;
  clinicId: string;
}

export function getDemoConfig(): DemoConfig | null {
  const userId = process.env.DENTRA_DEMO_USER_ID?.trim();
  const clinicId = process.env.DENTRA_DEMO_CLINIC_ID?.trim();
  return userId && clinicId ? { userId, clinicId } : null;
}

export function isDemoClinic(clinicId: string | null | undefined): boolean {
  const config = getDemoConfig();
  return !!config && !!clinicId && clinicId === config.clinicId;
}

