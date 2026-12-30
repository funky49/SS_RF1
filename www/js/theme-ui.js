import { getTheme, setTheme, onThemeChange } from "./theme.js";

export function bindThemeUI(root = document) {
  const buttons = root.querySelectorAll("[data-theme-set]");
  const sync = (theme) => {
    buttons.forEach((btn) => {
      const on = btn.dataset.themeSet === theme;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };
  buttons.forEach((btn) => btn.addEventListener("click", () => setTheme(btn.dataset.themeSet)));
  onThemeChange(sync);
  sync(getTheme());
}
