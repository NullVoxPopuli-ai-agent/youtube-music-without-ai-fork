/**
 * localStorage can throw, for example with blocked site data.
 * Then the app works, but forgets its lists on reload.
 */
export function readStored<T>(key: string): T | undefined {
  try {
    const text = localStorage.getItem(key);

    return text ? (JSON.parse(text) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /**
     * Nothing to do: see the comment of `readStored`.
     */
  }
}
