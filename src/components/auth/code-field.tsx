"use client";

import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { useTx } from "@/components/locale-provider";

/** The 6-digit code from the email. Phones offer to fill it in. */
export function CodeField({ invalid }: { invalid: boolean }) {
  const tx = useTx();
  return (
    <FormField label={tx("6-digit code")} htmlFor="code" required>
      <Input
        id="code"
        name="code"
        dir="ltr"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={12}
        required
        autoFocus
        aria-invalid={invalid}
        className="h-12 text-center text-2xl tracking-[0.4em] tabular-nums"
      />
    </FormField>
  );
}
