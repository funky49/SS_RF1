import { NavLink } from "react-router-dom";
import { TAB_DATA, TAB_GRAPH, TAB_TOYS } from "../config";
import { useT } from "../utils/useI18n";

export function TabBar() {
  const t = useT();
  return (
    <nav className="tabs" role="tablist" aria-label={t("nav.main")}>
      <NavLink to={`/${TAB_DATA}`} className={({ isActive }) => (isActive ? "tab active" : "tab")} role="tab">
        DATA
      </NavLink>
      <NavLink to={`/${TAB_GRAPH}`} className={({ isActive }) => (isActive ? "tab active" : "tab")} role="tab">
        GRAPH
      </NavLink>
      <NavLink to={`/${TAB_TOYS}`} className={({ isActive }) => (isActive ? "tab active" : "tab")} role="tab">
        {t("nav.tools")}
      </NavLink>
    </nav>
  );
}
