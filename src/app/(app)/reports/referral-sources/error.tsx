"use client";

import { RouteError } from "@/components/layout/route-error";

export default function ReferralSourcesError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} logLabel="ReferralSourcesPage" backHref="/reports" />;
}
