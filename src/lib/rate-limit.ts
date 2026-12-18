// In memory, so it resets on restart and applies per app process.
const WINDOW_MS = 15 * 60_000;
export const MAX_FAILURES = 5;

// Next.js bundles API routes and server actions separately, so the map lives on
// globalThis: both sign-in paths must count against the same limit.
const store = globalThis as unknown as {
  loginFailures?: Map<string, { count: number; resetAt: number }>;
};
const failures = (store.loginFailures ??= new Map());

export function isBlocked(key: string, now = Date.now()): boolean {
  const entry = failures.get(key);
  if (!entry) return false;
  if (entry.resetAt <= now) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordFailure(key: string, now = Date.now()): void {
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now) {
    failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearFailures(key: string): void {
  failures.delete(key);
}
