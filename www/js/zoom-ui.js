import { t } from "./i18n.js";
import { onLangChange } from "./lang.js";
import { ZOOM_PRESETS } from "./metrics.js";

const PRESETS = {
  "20-80": { key: "zoom.bass", range: "20–80 Hz", icon: "speaker" },
  "60-2800": { key: "zoom.voice", range: "60–2800 Hz", icon: "lips" },
  "20-20000": { key: "zoom.hearing", range: "20 Hz–20 kHz", icon: "ear" },
  "20-64000": { key: "zoom.cat", range: "20 Hz–64 kHz", icon: "cat" },
};

export function bindZoomUI(root = document) {
  const btn = root.getElementById("zoom-select");
  const menu = root.getElementById("zoom-menu");
  if (!btn || !menu) return null;

  const picker = btn.closest(".zoom-picker") || btn.parentElement;
  const iconUse = btn.querySelector("use");
  const nameEl = btn.querySelector(".zoom-name");
  const rangeEl = btn.querySelector(".zoom-range");
  const listeners = [];
  let value = "20-20000";
  let open = false;

  const options = () => [...menu.querySelectorAll("[data-zoom]")];

  function close() {
    open = false;
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  function paint() {
    const meta = PRESETS[value] || PRESETS["20-20000"];
    if (iconUse) iconUse.setAttribute("href", `#zoom-icon-${meta.icon}`);
    if (nameEl) {
      nameEl.dataset.i18n = meta.key;
      nameEl.textContent = t(meta.key);
    }
    if (rangeEl) rangeEl.textContent = meta.range;
    btn.setAttribute("aria-label", `${t("graph.zoom")}: ${t(meta.key)} ${meta.range}`);
    options().forEach((opt) => {
      const on = opt.dataset.zoom === value;
      opt.setAttribute("aria-selected", on ? "true" : "false");
      opt.classList.toggle("active", on);
    });
  }

  function setValue(next, fire = false) {
    if (!ZOOM_PRESETS.includes(next)) next = "20-20000";
    const changed = next !== value;
    value = next;
    paint();
    if (fire && changed) listeners.forEach((fn) => fn());
  }

  function openMenu() {
    if (btn.disabled) return;
    open = true;
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    const current = options().find((opt) => opt.dataset.zoom === value);
    current?.focus();
  }

  btn.addEventListener("click", () => {
    if (open) close();
    else openMenu();
  });
  btn.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      openMenu();
    }
  });

  options().forEach((opt) => {
    opt.addEventListener("click", () => {
      setValue(opt.dataset.zoom, true);
      close();
      btn.focus();
    });
  });

  menu.addEventListener("keydown", (ev) => {
    const opts = options();
    const i = opts.indexOf(document.activeElement);
    if (ev.key === "Escape") {
      ev.preventDefault();
      close();
      btn.focus();
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault();
      opts[Math.min(opts.length - 1, i + 1)]?.focus();
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      opts[Math.max(0, i - 1)]?.focus();
    } else if (ev.key === "Home") {
      ev.preventDefault();
      opts[0]?.focus();
    } else if (ev.key === "End") {
      ev.preventDefault();
      opts[opts.length - 1]?.focus();
    }
  });

  document.addEventListener("pointerdown", (ev) => {
    if (open && picker && !picker.contains(ev.target)) close();
  });

  onLangChange(() => paint());
  paint();

  return {
    get value() { return value; },
    set value(next) { setValue(next, false); },
    get disabled() { return btn.disabled; },
    set disabled(on) {
      btn.disabled = !!on;
      if (on) close();
    },
    addEventListener(type, fn) {
      if (type === "change") listeners.push(fn);
    },
  };
}
