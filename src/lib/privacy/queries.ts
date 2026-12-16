import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { ConsentRecord } from "@/lib/privacy/consents";

/** A patient's consent history, newest first. */
export async function getPatientConsents(patientId: string): Promise<ConsentRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patient_consents")
    .select("id, kind, granted, method, given_by, note, recorded_at, staff_profiles ( full_name )")
    .eq("patient_id", patientId)
    .order("recorded_at", { ascending: false });
  if (error) {
    console.error("getPatientConsents failed", error);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    kind: row.kind as ConsentRecord["kind"],
    granted: row.granted,
    method: row.method as ConsentRecord["method"],
    givenBy: row.given_by as ConsentRecord["givenBy"],
    note: row.note,
    recordedAt: row.recorded_at,
    recordedBy: row.staff_profiles?.full_name ?? null,
  }));
}
