import type { MetadataRoute } from "next";
import { getTx } from "@/lib/i18n/server";

/**
 * Makes Dentra installable: Chrome and Edge offer "Install Dentra", and it
 * then opens in its own window with its own icon on the desktop and
 * taskbar, like a desktop app. It still runs from the live site, so every
 * deploy reaches installed copies straight away.
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const tx = await getTx();
  return {
    id: "/",
    name: "Dentra",
    short_name: "Dentra",
    description: tx("Dental practice management, done right."),
    lang: tx.locale,
    dir: tx.locale === "ar" ? "rtl" : "ltr",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#072b20",
    theme_color: "#072b20",
    categories: ["business", "medical", "productivity"],
    icons: [
      { src: "/icons/dentra-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/dentra-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/dentra-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
