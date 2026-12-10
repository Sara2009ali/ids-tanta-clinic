"use client";

import { RouteError } from "@/components/layout/route-error";

export default function ProductDetailError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} logLabel="ProductDetailPage" backHref="/inventory/products" />;
}
