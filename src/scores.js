// Best results, kept in the browser. Lower is better for every value.
// Storage can be unavailable (private mode, blocked, full): the games still work.
export function createScores(gameId, storage) {
  const key = (variant) => `gridly:${gameId}:${variant}`;

  function best(variant) {
    try {
      return JSON.parse(storage.getItem(key(variant))) ?? {};
    } catch {
      return {};
    }
  }

  function record(variant, result) {
    const merged = best(variant);
    for (const [name, value] of Object.entries(result)) {
      merged[name] = Math.min(value, merged[name] ?? Infinity);
    }
    try {
      storage.setItem(key(variant), JSON.stringify(merged));
    } catch {
      // Not saved; nothing else to do.
    }
    return merged;
  }

  return { best, record };
}
