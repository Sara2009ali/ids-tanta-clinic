"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildDoctorsHref, type DoctorsQueryParams } from "@/components/doctors/doctors-query-params";
import { useTx } from "@/components/locale-provider";

const ALL_VALUE = "all";
const SEARCH_DEBOUNCE_MS = 300;

export function DoctorsFilters({ value }: { value: DoctorsQueryParams }) {
  const tx = useTx();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [priorQuery, setPriorQuery] = useState(value.query ?? "");
  const [searchText, setSearchText] = useState(value.query ?? "");
  if (priorQuery !== (value.query ?? "")) {
    setPriorQuery(value.query ?? "");
    setSearchText(value.query ?? "");
  }

  function navigate(updates: DoctorsQueryParams) {
    const href = buildDoctorsHref(value, updates);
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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-2">
      <SearchInput
        value={searchText}
        onChange={handleSearchChange}
        placeholder={tx("Search doctors...")}
        className="sm:min-w-56 sm:max-w-sm sm:flex-1"
      />

      <Select
        items={{ [ALL_VALUE]: tx("All statuses"), active: tx("Active"), inactive: tx("Inactive") }}
        value={value.status || ALL_VALUE}
        onValueChange={(v) => navigate({ status: !v || v === ALL_VALUE ? undefined : (v as "active" | "inactive") })}
      >
        <SelectTrigger className="w-full sm:w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{tx("All statuses")}</SelectItem>
          <SelectItem value="active">{tx("Active")}</SelectItem>
          <SelectItem value="inactive">{tx("Inactive")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
