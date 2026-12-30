import { useT } from "../utils/useI18n";

export function DataPage() {
  const t = useT();
  return (
    <section id="panel-data" className="panel" role="tabpanel">
      <p className="shell-note">{t("shell.pending")}</p>
    </section>
  );
}
