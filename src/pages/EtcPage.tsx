import { SettingsPanel } from "../components/SettingsPanel";
import { useT } from "../utils/useI18n";

export function EtcPage({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <section id="panel-toys" className="panel" role="tabpanel" hidden={hidden}>
      <SettingsPanel />
      <p className="shell-note">{t("shell.pending")}</p>
    </section>
  );
}
