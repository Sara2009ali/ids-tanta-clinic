"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useEnumLabels } from "@/components/enum-label";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COMPENSATION_RULE_TYPE_LABELS, type CompensationRuleType } from "@/types/domain";
import type { DoctorOption } from "@/lib/patients/queries";
import type { VisitType } from "@/types/domain";
import {
  buildCompensationRulesHref,
  DOCTOR_FILTER_CLINIC_WIDE,
  VISIT_TYPE_FILTER_ALL_PROCEDURES,
  type CompensationRulesQueryParams,
} from "@/components/compensation/compensation-rules-query-params";
import { useTx } from "@/components/locale-provider";

const ALL_VALUE = "all";
const SEARCH_DEBOUNCE_MS = 300;

export function CompensationRulesFilters({
  value,
  doctors,
  visitTypes,
}: {
  value: CompensationRulesQueryParams;
  doctors: DoctorOption[];
  visitTypes: VisitType[];
}) {
  const tx = useTx();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enumLabelMaps = useEnumLabels();

  const RULE_TYPE_OPTIONS = (Object.keys(COMPENSATION_RULE_TYPE_LABELS) as CompensationRuleType[]).map((value) => ({
    value,
    label: enumLabelMaps.compensationRuleType[value],
  }));

  // Same pattern as InvoicesFilters: keep the search box's local text in sync
  // when the query changes for a reason other than our own debounced
  // navigation (e.g. browser back/forward), adjusted during render rather
  // than in a useEffect.
  const [priorQuery, setPriorQuery] = useState(value.query ?? "");
  const [searchText, setSearchText] = useState(value.query ?? "");
  if (priorQuery !== (value.query ?? "")) {
    setPriorQuery(value.query ?? "");
    setSearchText(value.query ?? "");
  }

  function navigate(updates: CompensationRulesQueryParams) {
    const href = buildCompensationRulesHref(value, updates);
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  }

  function handleSearchChange(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    setSearchText(next);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      navigate({ query: next || undefined });
    }, SEARCH_DEBOUNCE_MS);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
      <SearchInput
        value={searchText}
        onChange={handleSearchChange}
        placeholder={tx("Search by doctor or procedure...")}
        className="sm:min-w-56 sm:max-w-sm sm:flex-1"
      />

      <Select
        items={{
          [ALL_VALUE]: tx("All doctors"),
          [DOCTOR_FILTER_CLINIC_WIDE]: tx("Clinic-wide only"),
          ...Object.fromEntries(doctors.map((d) => [d.id, tx("Dr. {name}", { name: d.full_name })])),
        }}
        value={value.doctorId || ALL_VALUE}
        onValueChange={(v) => navigate({ doctorId: !v || v === ALL_VALUE ? undefined : v })}
      >
        <SelectTrigger className="w-full sm:w-48">
          <SelectValue placeholder={tx("Doctor")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{tx("All doctors")}</SelectItem>
          <SelectItem value={DOCTOR_FILTER_CLINIC_WIDE}>{tx("Clinic-wide only")}</SelectItem>
          {doctors.map((doctor) => (
            <SelectItem key={doctor.id} value={doctor.id}>
              {tx("Dr.")}{" "}{doctor.full_name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        items={{
          [ALL_VALUE]: tx("All procedures"),
          [VISIT_TYPE_FILTER_ALL_PROCEDURES]: tx("Applies to every procedure"),
          ...Object.fromEntries(visitTypes.map((vt) => [vt.id, vt.name])),
        }}
        value={value.visitTypeId || ALL_VALUE}
        onValueChange={(v) => navigate({ visitTypeId: !v || v === ALL_VALUE ? undefined : v })}
      >
        <SelectTrigger className="w-full sm:w-48">
          <SelectValue placeholder={tx("Procedure")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{tx("All procedures")}</SelectItem>
          <SelectItem value={VISIT_TYPE_FILTER_ALL_PROCEDURES}>{tx("Applies to every procedure")}</SelectItem>
          {visitTypes.map((visitType) => (
            <SelectItem key={visitType.id} value={visitType.id}>
              {visitType.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        items={{ [ALL_VALUE]: tx("All types"), ...Object.fromEntries(RULE_TYPE_OPTIONS.map((o) => [o.value, o.label])) }}
        value={value.type || ALL_VALUE}
        onValueChange={(v) => navigate({ type: !v || v === ALL_VALUE ? undefined : v })}
      >
        <SelectTrigger className="w-full sm:w-40">
          <SelectValue placeholder={tx("Type")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{tx("All types")}</SelectItem>
          {RULE_TYPE_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
