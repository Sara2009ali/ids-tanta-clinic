"use client";

import { useEffect } from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, isLocale } from "@/lib/i18n/cookie";

const TEXT = {
  en: { title: "Something went wrong.", body: "The application couldn't load. Please try again.", retry: "Try again" },
  ar: { title: "حدث خطأ ما.", body: "تعذّر تحميل التطبيق. حاول مرة أخرى.", retry: "حاول مرة أخرى" },
} as const;

/** The root layout (and its locale provider) may be what crashed, so read the language cookie directly. */
function cookieLocale() {
  if (typeof document === "undefined") return DEFAULT_LOCALE;
  const value = document.cookie.split("; ").find((c) => c.startsWith(`${LOCALE_COOKIE_NAME}=`))?.split("=")[1];
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/**
 * Last-resort boundary for failures in the root layout itself (where even
 * ThemeProvider/Toaster may not have mounted) — must render its own
 * <html>/<body> and can't assume any app-level provider is available, so
 * this stays deliberately minimal and self-contained rather than reusing
 * the themed ui/* components every other error.tsx uses.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const locale = cookieLocale();
  const text = TEXT[locale];
  useEffect(() => {
    console.error("Root layout failed to render", error);
  }, [error]);

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif" }}>
        <div
          style={{
            display: "flex",
            minHeight: "100vh",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.75rem",
            padding: "1.5rem",
            textAlign: "center",
            color: "#2a251f",
            backgroundColor: "#fafaf8",
          }}
        >
          <p style={{ fontSize: "0.95rem", fontWeight: 600, margin: 0 }}>{text.title}</p>
          <p style={{ fontSize: "0.875rem", color: "#79726b", margin: 0 }}>
            {text.body}
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: "0.5rem",
              padding: "0.5rem 1rem",
              fontSize: "0.875rem",
              fontWeight: 500,
              color: "#fafaf8",
              backgroundColor: "#1e5c46",
              border: "none",
              borderRadius: "0.5rem",
              cursor: "pointer",
            }}
          >
            {text.retry}
          </button>
        </div>
      </body>
    </html>
  );
}
