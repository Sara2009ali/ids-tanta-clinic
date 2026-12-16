import { PatientImport } from "@/components/patients/patient-import";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

export default async function ImportPatientsPage() {
  await requirePermission(PERMISSIONS.PATIENTS_CREATE);
  const tx = await getTx();

  return (
    <div className="space-y-6">
      <div>
        <h1 className={typography.pageTitle}>{tx("Import patients")}</h1>
        <p className="text-sm text-muted-foreground">{tx("Add many patients at once from an Excel or CSV file.")}</p>
      </div>
      <PatientImport />
    </div>
  );
}
