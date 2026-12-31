import { AMERICAN, METRIC, SYSTEMS, UNITS_KEY, type UnitSystem } from "../config.ts";
import { isSystemValue, readCached, writePref } from "./storage.ts";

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

const M_PER_FT = 0.3048;
const M_PER_MI = 1609.344;
const M_PER_IN = 0.0254;
const KMH_PER_MPS = 3.6;
const MPH_PER_MPS = 2.2369362920544;

const sys = (system?: string) => (isSystem(system) ? system : getSystem());
const isUS = (system?: string) => sys(system) === AMERICAN;

export type Quantity = { value: number; unit: string; digits: number };
export type FormatOpts = { system?: string; digits?: number; large?: boolean };

export function metersToFeet(m: number) {
  return m / M_PER_FT;
}
export function feetToMeters(ft: number) {
  return ft * M_PER_FT;
}
export function metersToMiles(m: number) {
  return m / M_PER_MI;
}
export function celsiusToFahrenheit(c: number) {
  return (c * 9) / 5 + 32;
}
export function fahrenheitToCelsius(f: number) {
  return ((f - 32) * 5) / 9;
}

export function distance(meters: number, system?: string): Quantity {
  if (isUS(system)) {
    const ft = metersToFeet(meters);
    return Math.abs(ft) < 1000
      ? { value: ft, unit: "ft", digits: 0 }
      : { value: metersToMiles(meters), unit: "mi", digits: 2 };
  }
  return Math.abs(meters) < 1000
    ? { value: meters, unit: "m", digits: 0 }
    : { value: meters / 1000, unit: "km", digits: 2 };
}

export function length(meters: number, system?: string): Quantity {
  if (isUS(system)) {
    const ft = metersToFeet(meters);
    return Math.abs(ft) < 1
      ? { value: meters / M_PER_IN, unit: "in", digits: 0 }
      : { value: ft, unit: "ft", digits: 1 };
  }
  return Math.abs(meters) < 1
    ? { value: meters * 100, unit: "cm", digits: 0 }
    : { value: meters, unit: "m", digits: 1 };
}

export function speed(metersPerSecond: number, system?: string, { large = false } = {}): Quantity {
  if (large) {
    return isUS(system)
      ? { value: metersPerSecond * MPH_PER_MPS, unit: "mph", digits: 1 }
      : { value: metersPerSecond * KMH_PER_MPS, unit: "km/h", digits: 1 };
  }
  return isUS(system)
    ? { value: metersToFeet(metersPerSecond), unit: "ft/s", digits: 1 }
    : { value: metersPerSecond, unit: "m/s", digits: 1 };
}

export function temperatureUnit(system?: string) {
  return isUS(system) ? "°F" : "°C";
}

export function temperature(celsius: number, system?: string): Quantity {
  return isUS(system)
    ? { value: celsiusToFahrenheit(celsius), unit: "°F", digits: 1 }
    : { value: celsius, unit: "°C", digits: 1 };
}

export function temperatureToCelsius(value: number, system?: string) {
  return isUS(system) ? fahrenheitToCelsius(value) : value;
}

export function formatQuantity({ value, unit, digits }: Quantity, opts: FormatOpts = {}) {
  let shown = value.toFixed(opts.digits ?? digits);
  if (Number(shown) === 0) shown = shown.replace("-", "");
  return unit.startsWith("°") ? `${shown}${unit}` : `${shown} ${unit}`;
}

export function formatDistance(meters: number, opts: FormatOpts = {}) {
  return formatQuantity(distance(meters, opts.system), opts);
}
export function formatLength(meters: number, opts: FormatOpts = {}) {
  return formatQuantity(length(meters, opts.system), opts);
}
export function formatSpeed(metersPerSecond: number, opts: FormatOpts = {}) {
  return formatQuantity(speed(metersPerSecond, opts.system, opts), opts);
}
export function formatTemperature(celsius: number, opts: FormatOpts = {}) {
  return formatQuantity(temperature(celsius, opts.system), opts);
}

export function unitLabel(kind: string, system?: string, opts: FormatOpts = {}) {
  const s = sys(system);
  if (kind === "temperature") return temperatureUnit(s);
  if (kind === "distance") return s === AMERICAN ? "ft / mi" : "m / km";
  if (kind === "length") return s === AMERICAN ? "ft" : "m";
  if (kind === "speed") return speed(0, s, opts).unit;
  return "";
}
