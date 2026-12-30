import { SettingsPanel } from "../components/SettingsPanel";
import { useT } from "../utils/useI18n";

export function EtcPage() {
  const t = useT();
  return (
    <section id="panel-toys" className="panel" role="tabpanel">
      <SettingsPanel />
      <p className="shell-note">{t("shell.pending")}</p>
    </section>
  );
}
