import { KhatamStar } from "@/components/brand/ornament";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * The royal page header: a small gold eyebrow with the khatam star, the serif
 * title, an optional line under it, and the page's actions on the other side.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("royal-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0 space-y-1.5">
        {eyebrow && (
          <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-gold-text">
            <KhatamStar className="size-3.5" />
            {eyebrow}
          </p>
        )}
        <h1 className={cn(typography.pageTitle, "text-balance sm:text-4xl")}>{title}</h1>
        {description && <div className="text-sm text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
