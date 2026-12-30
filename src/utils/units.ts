import { AMERICAN, METRIC, SYSTEMS, UNITS_KEY, type UnitSystem } from "../config";
import { isSystemValue, readCached, writePref } from "./storage";

type Listener = (system: UnitSystem) => void;

const listeners = new Set<Listener>();
let current: UnitSystem | null = null;

export { METRIC, AMERICAN, SYSTEMS };

export function isSystem(value: unknown): value is UnitSystem {
  return isSystemValue(value);
}

export function detectSystem(language?: string): UnitSystem {
  const lang = language ?? (typeof navigator !== "undefined" ? navigator.language : "");
  return /(^|[-_])US$/i.test(String(lang || "")) ? AMERICAN : METRIC;
}

export function getSystem(): UnitSystem {
  if (!current) {
    const stored = readCached(UNITS_KEY);
    current = isSystem(stored) ? stored : detectSystem();
  }
  return current;
}

export function setSystem(system: string): UnitSystem {
  if (!isSystem(system)) return getSystem();
  const changed = system !== getSystem();
  current = system;
  void writePref(UNITS_KEY, system);
  if (changed) listeners.forEach((fn) => fn(system));
  return system;
}

export function hydrateUnits() {
  current = null;
  return getSystem();
}

export function onUnitsChange(fn: Listener, { immediate = false } = {}) {
  listeners.add(fn);
  if (immediate) fn(getSystem());
  return () => listeners.delete(fn);
}

export function resetUnitsForTests() {
  current = null;
  listeners.clear();
}
