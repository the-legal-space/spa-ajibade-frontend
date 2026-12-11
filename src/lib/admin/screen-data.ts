// The last data each admin screen loaded, by name. The background preload fills it before a screen is
// opened, and every load updates it, so opening a screen shows its data at once while a fresh copy loads.

const saved = new Map<string, unknown>();

export function hasScreenData(key: string) {
  return saved.has(key);
}

export function getScreenData<T>(key: string): T {
  // A copy, so a screen changing its data can't change what the next visit starts from.
  return structuredClone(saved.get(key)) as T;
}

export function setScreenData(key: string, value: unknown) {
  saved.set(key, value);
}
