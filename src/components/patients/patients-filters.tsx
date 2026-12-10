"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useEnumLabels } from "@/components/enum-label";
import { useTranslation } from "@/components/locale-provider";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PATIENT_STATUS_LABELS, type PatientStatus } from "@/types/domain";
import type { DoctorOption } from "@/lib/patients/queries";
import { buildPatientsHref, type PatientsQueryParams } from "@/components/patients/patients-query-params";

const ALL_VALUE = "all";
const SEARCH_DEBOUNCE_MS = 300;

const GENDER_VALUES = ["male", "female", "other", "unspecified"] as const;

export function PatientsFilters({
  value,
  doctors,
}: {
  value: PatientsQueryParams;
  doctors: DoctorOption[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enumLabelMaps = useEnumLabels();
  const t = useTranslation().patients.filters;
  const GENDER_OPTIONS = GENDER_VALUES.map((value) => ({ value, label: enumLabelMaps.gender[value] }));

  const STATUS_OPTIONS: { value: PatientStatus; label: string }[] = (
    Object.keys(PATIENT_STATUS_LABELS) as PatientStatus[]
  ).map((value) => ({ value, label: enumLabelMaps.patientStatus[value] }));

  const GENDER_ITEMS: Record<string, string> = {
    [ALL_VALUE]: t.allGenders,
    ...Object.fromEntries(GENDER_OPTIONS.map((o) => [o.value, o.label])),
  };

  const STATUS_ITEMS: Record<string, string> = {
    [ALL_VALUE]: t.allStatuses,
    ...Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o.label])),
  };

  // Keep the search box's local text in sync when the query changes for a reason
  // other than our own debounced navigation (e.g. "Clear filters" or browser back/forward).
  // This adjusts state during render, per React's guidance, rather than in a useEffect.
  const [priorQuery, setPriorQuery] = useState(value.query ?? "");
  const [searchText, setSearchText] = useState(value.query ?? "");
  if (priorQuery !== (value.query ?? "")) {
    setPriorQuery(value.query ?? "");
    setSearchText(value.query ?? "");
  }

  function navigate(updates: PatientsQueryParams) {
    const href = buildPatientsHref(value, { page: undefined, ...updates });
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  }

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.value;
    setSearchText(next);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      navigate({ query: next || undefined });
    }, SEARCH_DEBOUNCE_MS);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-2">
      <SearchInput
        value={searchText}
        onChange={handleSearchChange}
        placeholder={t.searchPlaceholder}
        className="sm:min-w-56 sm:max-w-sm sm:flex-1"
      />

      <Select
        items={GENDER_ITEMS}
        value={value.gender || ALL_VALUE}
        onValueChange={(v) => navigate({ gender: !v || v === ALL_VALUE ? undefined : v })}
      >
        <SelectTrigger className="w-full sm:w-40">
          <SelectValue placeholder={t.genderPlaceholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{t.allGenders}</SelectItem>
          {GENDER_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        items={STATUS_ITEMS}
        value={value.status || ALL_VALUE}
        onValueChange={(v) => navigate({ status: !v || v === ALL_VALUE ? undefined : v })}
      >
        <SelectTrigger className="w-full sm:w-40">
          <SelectValue placeholder={t.statusPlaceholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{t.allStatuses}</SelectItem>
          {STATUS_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        items={{ [ALL_VALUE]: t.allDoctors, ...Object.fromEntries(doctors.map((d) => [d.id, d.full_name])) }}
        value={value.doctorId || ALL_VALUE}
        onValueChange={(v) => navigate({ doctorId: !v || v === ALL_VALUE ? undefined : v })}
      >
        <SelectTrigger className="w-full sm:w-48">
          <SelectValue placeholder={t.doctorPlaceholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{t.allDoctors}</SelectItem>
          {doctors.map((doctor) => (
            <SelectItem key={doctor.id} value={doctor.id}>
              {doctor.full_name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
