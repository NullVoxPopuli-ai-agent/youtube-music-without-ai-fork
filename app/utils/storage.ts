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

/**
 * For what must not outlive the tab, such as the sign-in token.
 */
export function readSession<T>(key: string): T | undefined {
  try {
    const text = sessionStorage.getItem(key);

    return text ? (JSON.parse(text) as T) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * `undefined` removes the value.
 */
export function writeSession(key: string, value: unknown) {
  try {
    if (value === undefined) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /**
     * Nothing to do: see the comment of `readStored`.
     */
  }
}
