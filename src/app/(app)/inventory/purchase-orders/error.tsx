"use client";

import { RouteError } from "@/components/layout/route-error";

export default function PurchaseOrdersError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} logLabel="PurchaseOrdersPage" backHref="/inventory" />;
}
