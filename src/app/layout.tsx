import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { LocaleProvider } from "@/components/locale-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { PwaSetup } from "@/components/pwa/pwa-setup";
import { getLocale, getTx } from "@/lib/i18n/server";
import { directionFor } from "@/lib/i18n/cookie";
import "./fonts.css";
import "./globals.css";

/**
 * The fonts live in public/fonts (see fonts.css). Inter and Newsreader are
 * the Latin body and heading faces; neither has Arabic, so Arabic mode leads
 * with Noto Sans Arabic for body text and Amiri, a classical serif, for
 * headings (the [dir="rtl"] block in globals.css). These are the files each
 * language needs on every page, so the browser fetches them right away.
 */
const PRELOADED_FONTS = {
  ar: ["noto-sans-arabic-arabic", "amiri-arabic-400"],
  en: ["inter-latin", "newsreader-latin"],
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getTx();
  return {
    title: "Dentra",
    description: tx("Dental practice management, done right."),
    applicationName: "Dentra",
    appleWebApp: { capable: true, title: "Dentra", statusBarStyle: "black-translucent" },
    icons: { apple: "/icons/dentra-apple-180.png" },
  };
}

/** The installed app's title bar takes the brand emerald. */
export const viewport: Viewport = {
  themeColor: "#072b20",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      dir={directionFor(locale)}
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <head>
        {PRELOADED_FONTS[locale].map((name) => (
          <link key={name} rel="preload" href={`/fonts/${name}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <LocaleProvider initialLocale={locale}>
            <TooltipProvider>{children}</TooltipProvider>
            <Toaster />
            <PwaSetup />
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
