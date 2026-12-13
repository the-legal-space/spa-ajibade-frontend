/**
 * Someone else saved the same record first: puts this person's changes on top of the newer copy, so nothing
 * they typed is lost. `base` is what they started from, `mine` what they have now, `latest` what's saved.
 */
export function mergeChanges<T extends Record<string, unknown>>(
  base: T,
  mine: T,
  latest: T,
): T {
  const merged: Record<string, unknown> = { ...latest };
  for (const [key, value] of Object.entries(mine)) {
    const changed = JSON.stringify(value) !== JSON.stringify(base[key]);
    if (changed && key !== "revision") merged[key] = value;
  }
  return merged as T;
}
