import Link from "next/link";
import { CalendarCheck2, Receipt, Users2 } from "lucide-react";
import { AuthLocaleSwitch } from "@/components/auth/auth-locale-switch";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { DentraMark } from "@/components/brand/dentra-mark";
import { GoldDustToothLazy } from "@/components/motion/gold-dust-tooth-lazy";
import { getTx } from "@/lib/i18n/server";

// Pinned to the brand's royal emerald in both themes — unlike buttons/links,
// --primary flips to a bright accent tone in dark mode (for legibility on dark
// surfaces), which would turn these panels a jarring mint green if left themed.
const royalPanel = {
  "--primary": "oklch(0.33 0.085 160)",
  "--primary-foreground": "oklch(0.97 0.015 88)",
  background:
    "radial-gradient(80% 65% at 50% 60%, oklch(0.47 0.115 160) 0%, transparent 70%), linear-gradient(165deg, oklch(0.35 0.09 160), oklch(0.23 0.062 162))",
} as React.CSSProperties;

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const tx = await getTx();
  const dict = getDictionary(await getLocale()).auth.layout;
  const highlights = [
    { icon: Users2, text: dict.highlightRecords },
    { icon: CalendarCheck2, text: dict.highlightScheduling },
    { icon: Receipt, text: dict.highlightBilling },
  ];

  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div
        className="relative hidden grid-rows-[auto_1fr_auto] overflow-hidden bg-primary px-12 py-10 text-primary-foreground lg:grid"
        style={royalPanel}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_15%_0%,oklch(0.62_0.13_160/0.28)_0%,transparent_60%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.04] [background-image:linear-gradient(oklch(1_0_0)_1px,transparent_1px),linear-gradient(90deg,oklch(1_0_0)_1px,transparent_1px)] [background-size:40px_40px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -right-24 size-96 rounded-full bg-[oklch(0.78_0.11_84/0.08)] blur-3xl"
        />
        <GoldDustToothLazy className="pointer-events-none absolute -bottom-10 -end-16 size-[22rem] xl:size-[34rem] opacity-90 [mask-image:radial-gradient(closest-side,black_70%,transparent)]" />

        <Link href="/login" className="relative flex items-center gap-2.5">
          <DentraMark className="size-14" />
          <span className="font-heading text-2xl font-medium text-royal-gold">{tx("Dentra")}</span>
        </Link>

        <div className="relative flex max-w-md flex-col justify-center space-y-8">
          <p className="font-heading text-4xl leading-[1.2] font-medium text-balance">
            {dict.tagline}
          </p>
          <ul className="space-y-4">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-primary-foreground/80">
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[oklch(0.8_0.11_84/0.12)] text-[oklch(0.85_0.1_86)] ring-1 ring-[oklch(0.8_0.11_84/0.3)]">
                  <Icon className="size-3.5" />
                </div>
                <span className="pt-0.5">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-primary-foreground/45">
          {dict.footer}
        </p>
      </div>

      <div className="relative flex min-h-svh flex-1 flex-col overflow-hidden bg-background lg:items-center lg:justify-center lg:p-6">
        {/* Phones and tablets: the same emerald and gold dust as a band above the form. */}
        <div
          className="relative h-[34svh] max-h-80 min-h-48 shrink-0 overflow-hidden rounded-b-[2rem] text-primary-foreground lg:hidden"
          style={royalPanel}
        >
          <GoldDustToothLazy className="pointer-events-none absolute inset-x-0 -bottom-2 top-8 [mask-image:linear-gradient(transparent,black_18%,black_88%,transparent)]" />
          <Link href="/login" className="absolute start-5 top-4 flex items-center gap-2">
            <DentraMark className="size-10" />
            <span className="font-heading text-xl font-medium text-royal-gold">{tx("Dentra")}</span>
          </Link>
        </div>
        <div className="absolute end-4 top-5 z-10 max-lg:text-[oklch(0.97_0.015_88)] lg:top-4">
          <AuthLocaleSwitch />
        </div>
        {/* Royal emerald for the main button in both themes, matching the panel beside it. */}
        <div className="relative mx-auto w-full max-w-sm max-lg:px-6 max-lg:py-8 lg:mx-0 [--primary-foreground:oklch(0.98_0.012_90)] [--primary:oklch(0.47_0.115_160)] animate-in fade-in zoom-in-95 duration-500">
          {children}
        </div>
      </div>
    </div>
  );
}
