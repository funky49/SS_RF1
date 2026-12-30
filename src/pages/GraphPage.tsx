import { useT } from "../utils/useI18n";

export function GraphPage() {
  const t = useT();
  return (
    <section id="panel-graph" className="panel" role="tabpanel">
      <p className="shell-note">{t("shell.pending")}</p>
    </section>
  );
}
