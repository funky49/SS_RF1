import { Preferences } from "@capacitor/preferences";

export type PrefsBackend = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
};

const capacitorBackend: PrefsBackend = {
  async get(key) {
    const { value } = await Preferences.get({ key });
    return value;
  },
  async set(key, value) {
    await Preferences.set({ key, value });
  },
  async remove(key) {
    await Preferences.remove({ key });
  },
};

let backend: PrefsBackend = capacitorBackend;

export function setPrefsBackend(next: PrefsBackend | null) {
  backend = next ?? capacitorBackend;
}

export function getPrefsBackend() {
  return backend;
}
