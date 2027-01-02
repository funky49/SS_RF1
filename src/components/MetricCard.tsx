import type { ReactNode } from "react";

type MetricCardProps = {
  title: string;
  label: string;
  valueId: string;
  holdId?: string;
  extraId?: string;
  reading: string;
  def: ReactNode;
  children?: ReactNode;
};

export function MetricCard({ title, label, valueId, holdId, extraId, reading, def, children }: MetricCardProps) {
  return (
    <div className={`metric metric-${reading}`} data-reading={reading} title={title}>
      <span className="metric-label">{label}</span>
      <span id={valueId} className="metric-value" />
      {holdId ? <span id={holdId} className="metric-hold" /> : null}
      {extraId ? <span id={extraId} className="metric-hold" /> : null}
      {children}
      <p className="metric-def">{def}</p>
    </div>
  );
}
