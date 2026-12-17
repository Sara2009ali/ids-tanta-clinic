/**
 * Re-mounts whenever the top-level section changes (Dashboard → Patients…),
 * so each section arrives with the same soft rise instead of a hard cut.
 * The animation ends on `transform: none`, so nothing fixed inside is affected
 * once it settles.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="royal-page">{children}</div>;
}
