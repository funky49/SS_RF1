import { migrateLegacyStorage } from "./storage";
import { hydrateLang } from "./lang";
import { hydrateTheme } from "./theme";
import { hydrateUnits } from "./units";
import { applyDocumentLang } from "./i18n";

export async function hydrateShell() {
  await migrateLegacyStorage();
  hydrateTheme();
  hydrateLang();
  hydrateUnits();
  applyDocumentLang();
}
