/**
 * The living canvas behind every app page: two soft light pools (emerald and
 * gold) drifting very slowly, plus the khatam lattice fading out from the top.
 * Pure CSS, no JavaScript; still under prefers-reduced-motion.
 */
export function AmbientBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="ambient-pool-a absolute -top-[30%] -start-[20%] size-[75vmax] rounded-full" />
      <div className="ambient-pool-b absolute -bottom-[35%] -end-[15%] size-[65vmax] rounded-full" />
      <div
        className="khatam absolute inset-x-0 top-0 h-72"
        style={
          {
            "--khatam-opacity": "0.05",
            "--khatam-mask": "linear-gradient(to bottom, black, transparent)",
          } as React.CSSProperties
        }
      />
    </div>
  );
}
