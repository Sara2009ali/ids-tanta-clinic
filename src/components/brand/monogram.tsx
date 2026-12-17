import { cn } from "@/lib/utils";

/** Emerald, teal, jade and two golds: every name lands on one, always the same one. */
const TONES = [
  "linear-gradient(150deg, oklch(0.42 0.085 165), oklch(0.3 0.065 167))",
  "linear-gradient(150deg, oklch(0.46 0.07 190), oklch(0.32 0.06 195))",
  "linear-gradient(150deg, oklch(0.52 0.09 150), oklch(0.36 0.08 155))",
  "linear-gradient(150deg, oklch(0.62 0.1 80), oklch(0.46 0.09 72))",
  "linear-gradient(150deg, oklch(0.38 0.06 175), oklch(0.26 0.045 178))",
  "linear-gradient(150deg, oklch(0.56 0.08 95), oklch(0.42 0.07 88))",
];

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(value);
}

/**
 * Up to two initials, first and last word. A zero-width non-joiner keeps
 * Arabic letters from joining into a ligature ("أ‌ح", not one glyph).
 */
export function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "·";
  const first = Array.from(words[0])[0] ?? "";
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? "") : "";
  return `${first}‌${last}`.toUpperCase();
}

/** A patient's initials on a jewel-toned disc with a thin gold ring. */
export function MonogramAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold tracking-wide text-[oklch(0.97_0.02_88)] shadow-elevation-low ring-1 ring-gold/45 ring-offset-1 ring-offset-background",
        className,
      )}
      style={{ background: TONES[hash(name) % TONES.length] }}
    >
      {monogram(name)}
    </span>
  );
}
