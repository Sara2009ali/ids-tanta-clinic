"use client";

import { useActionState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { startDemo, type DemoFormState } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { useTx } from "@/components/locale-provider";

const initialState: DemoFormState = {};

/** "Try the demo": opens the sample clinic in one click, no email or password. */
export function DemoButton() {
  const tx = useTx();
  const [state, formAction, pending] = useActionState(startDemo, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {tx("or")}
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button
        type="submit"
        variant="outline"
        size="lg"
        className="w-full border-gold/45 text-gold-text hover:bg-gold/10"
        disabled={pending}
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {tx("Try the demo")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {tx("A sample clinic to explore freely, no account needed.")}
      </p>
      {state.error && (
        <p className="text-center text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
