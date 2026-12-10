"use client";

import { RouteError } from "@/components/layout/route-error";

export default function InventorySuppliersError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} logLabel="InventorySuppliersPage" backHref="/inventory" />;
}
