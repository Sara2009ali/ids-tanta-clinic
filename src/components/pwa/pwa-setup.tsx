"use client";

import { useEffect } from "react";
import { setInstallPrompt, type InstallPromptEvent } from "@/components/pwa/install-prompt";

/**
 * Registers the service worker (production only, so local development never
 * runs stale code) and catches the browser's install offer for the
 * "Install Dentra" button. Renders nothing.
 */
export function PwaSetup() {
  useEffect(() => {
    function onPrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    }
    function onInstalled() {
      setInstallPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
        console.error("[pwa] service worker registration failed", error);
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return null;
}
