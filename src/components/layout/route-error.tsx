"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/components/locale-provider";

/**
 * Shared body for every route's error.tsx boundary — one translated
 * implementation instead of ~40 hand-copied English ones. Each boundary
 * passes its own log label (so server logs still say which page failed)
 * and, for nested pages, where "Back" should go.
 */
export function RouteError({
  error,
  reset,
  logLabel,
  backHref,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  logLabel: string;
  backHref?: string;
}) {
  const { common } = useTranslation();

  useEffect(() => {
    console.error(`${logLabel} failed to render`, error);
  }, [error, logLabel]);

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-24 text-center">
      <AlertTriangle className="size-8 text-muted-foreground" />
      <div className="space-y-1">
        <p className="text-sm font-medium">{common.errorTitle}</p>
        <p className="text-sm text-muted-foreground">{common.errorBody}</p>
      </div>
      <div className="flex items-center gap-2 pt-2">
        {backHref && (
          <Button variant="outline" size="sm" render={<Link href={backHref} />}>
            {common.back}
          </Button>
        )}
        <Button size="sm" onClick={reset}>
          {common.tryAgain}
        </Button>
      </div>
    </div>
  );
}
