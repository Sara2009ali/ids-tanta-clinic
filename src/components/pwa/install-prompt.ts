"use client";

/**
 * Chrome and Edge fire `beforeinstallprompt` once, early, when Dentra can be
 * installed. It's caught here as soon as the app loads (PwaSetup listens from
 * the root layout) and kept until a button asks for it, since the button
 * itself may mount later.
 */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function setInstallPrompt(event: InstallPromptEvent | null) {
  deferred = event;
  emit();
}

export function getInstallPrompt(): InstallPromptEvent | null {
  return deferred;
}

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
