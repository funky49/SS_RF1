import { useT } from "../utils/useI18n";

export function GraphPage({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <section id="panel-graph" className="panel" role="tabpanel" hidden={hidden}>
      <p className="shell-note">{t("shell.pending")}</p>
    </section>
  );
}
