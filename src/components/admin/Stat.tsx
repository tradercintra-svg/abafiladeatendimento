export function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border bg-card p-3 shadow-soft sm:p-5">
      <div className="mb-1 text-primary [&_svg]:size-5">{icon}</div>
      <p className="font-display text-2xl font-bold sm:text-3xl">{value}</p>
      <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
    </div>
  );
}
