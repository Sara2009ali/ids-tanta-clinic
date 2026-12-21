"use client";

import { useSyncExternalStore } from "react";
import { MonitorDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTx } from "@/components/locale-provider";
import { getInstallPrompt, setInstallPrompt, subscribeInstallPrompt } from "@/components/pwa/install-prompt";

/**
 * "Install Dentra": shown only while the browser offers to install the app
 * (Chrome or Edge, not yet installed). One click opens the browser's own
 * install dialog; afterwards Dentra opens in its own window from the
 * desktop or taskbar.
 */
export function InstallAppButton() {
  const tx = useTx();
  const prompt = useSyncExternalStore(subscribeInstallPrompt, getInstallPrompt, () => null);
  if (!prompt) return null;

  async function install() {
    const event = getInstallPrompt();
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    // The browser offers each prompt once; it fires a fresh one if it can ask again.
    setInstallPrompt(null);
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={install}
      className="border-gold/45 text-gold-text hover:bg-gold/10"
      title={tx("Install Dentra on this computer")}
    >
      <MonitorDown className="size-4" />
      <span className="hidden sm:inline">{tx("Install Dentra")}</span>
      <span className="sr-only sm:hidden">{tx("Install Dentra")}</span>
    </Button>
  );
}
