import { FlaskConical } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import { getTx } from "@/lib/i18n/server";

/** Shown on every page of the demo clinic: what this is, and a way out to a real sign-in. */
export async function DemoBanner() {
  const tx = await getTx();
  return (
    <div className="royal-rise mb-5 flex flex-col gap-2 rounded-2xl bg-gold/10 px-4 py-3 text-sm ring-1 ring-gold/35 sm:flex-row sm:items-center">
      <FlaskConical className="hidden size-4 shrink-0 text-gold-text sm:block" aria-hidden="true" />
      <p className="flex-1">
        <span className="font-medium text-gold-text">{tx("You're in the demo clinic.")}</span>{" "}
        <span className="text-muted-foreground">
          {tx("Try anything. Other visitors can see what you add, so please don't enter real patient details.")}
        </span>
      </p>
      <form action={logout}>
        <button type="submit" className="text-sm font-medium text-gold-text underline-offset-4 hover:underline">
          {tx("Sign in to your clinic")}
        </button>
      </form>
    </div>
  );
}
