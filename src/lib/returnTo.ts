const KEY = "ibloov.returnTo";
const MAX_AGE_MS = 15 * 60 * 1000;

/** Only same-site paths are allowed, so a saved value can never send people to another site. */
export const isSafeReturnPath = (path: unknown): path is string =>
  typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") &&
  !/^\/(signin|signup|forgot-password|reset-password)(\/|\?|#|$)/.test(path);

/** Remember where a signed-out visitor was heading so sign-in can bring them back. */
export const saveReturnTo = (path: string = window.location.pathname + window.location.search) => {
  if (!isSafeReturnPath(path)) return;
  try { sessionStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() })); } catch { /* storage unavailable */ }
};

export const takeReturnTo = (now: number = Date.now()): string | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return null;
    const { path, at } = JSON.parse(raw);
    return isSafeReturnPath(path) && typeof at === "number" && now - at < MAX_AGE_MS ? path : null;
  } catch { return null; }
};
