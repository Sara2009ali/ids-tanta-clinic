"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DoctorOption } from "@/lib/patients/queries";
import { useTx } from "@/components/locale-provider";

export function DoctorSelect({
  doctors,
  defaultValue,
  id = "preferred_dentist_id",
  name = "preferred_dentist_id",
}: {
  doctors: DoctorOption[];
  defaultValue?: string | null;
  id?: string;
  name?: string;
}) {
  const tx = useTx();
  return (
    <Select
      name={name}
      items={Object.fromEntries(doctors.map((d) => [d.id, tx("Dr. {name}", { name: d.full_name })]))}
      defaultValue={defaultValue ?? undefined}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={doctors.length ? tx("Select a doctor") : tx("No doctors yet")} />
      </SelectTrigger>
      <SelectContent>
        {doctors.map((doctor) => (
          <SelectItem key={doctor.id} value={doctor.id}>
            {tx("Dr.")}{" "}{doctor.full_name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
