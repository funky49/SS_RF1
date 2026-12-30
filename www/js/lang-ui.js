import { getLang, setLang, onLangChange } from "./lang.js";

export function bindLangUI(root = document) {
  const buttons = root.querySelectorAll("[data-lang-set]");
  const sync = (lang) => {
    buttons.forEach((btn) => {
      const on = btn.dataset.langSet === lang;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      if (btn.dataset.langSet === "tlh") {
        btn.textContent = lang === "tlh" ? "tlhIngan Hol" : "Klingon";
      }
    });
  };
  buttons.forEach((btn) => btn.addEventListener("click", () => setLang(btn.dataset.langSet)));
  onLangChange(sync);
  sync(getLang());
}
