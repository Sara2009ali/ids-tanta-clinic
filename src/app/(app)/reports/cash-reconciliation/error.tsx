"use client";

import { RouteError } from "@/components/layout/route-error";

export default function CashReconciliationError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} logLabel="CashReconciliationPage" backHref="/reports" />;
}
