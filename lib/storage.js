// SolRadar — watchlist persistence helpers.
// Pure functions over a Storage-like object ({ getItem, setItem }) so they can
// be unit-tested in Node with a fake. They NEVER throw: corrupt JSON, blocked
// storage (private mode), or a full quota must not break the app.

/** Load the watchlist mint set. Any problem -> empty set. */
export function loadWatchlist(storage, key) {
  try {
    if (!storage) return new Set();
    const raw = storage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x) => typeof x === "string"));
  } catch {
    return new Set();
  }
}

/** Persist the watchlist mint set. Returns true on success, false if storage
 *  is unavailable or over quota (the in-memory set keeps working either way). */
export function saveWatchlist(storage, key, mintSet) {
  try {
    if (!storage) return false;
    storage.setItem(key, JSON.stringify([...mintSet]));
    return true;
  } catch {
    return false;
  }
}
