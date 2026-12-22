// Browser side of accounts: keeps the Netlify Identity session alive, and
// remembers what was made before signing in. The Identity library is only
// loaded when there is a session to look after.

const cookie = (name: string) => document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

export const hasSession = () => Boolean(cookie("nf_jwt") || cookie("nf_refresh"));

function expiresIn(jwt: string | undefined) {
  try {
    const payload = jwt!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).exp - Date.now() / 1000;
  } catch {
    return 0;
  }
}

/** Identity sets cookies that end with the browser session: keep them 30 days. */
export function keepSignedIn() {
  for (const name of ["nf_jwt", "nf_refresh"]) {
    const value = cookie(name);
    if (value) document.cookie = `${name}=${value}; path=/; secure; samesite=lax; max-age=${30 * 86400}`;
  }
}

/** Renew the hourly session token if needed. Returns whether someone is signed in. */
export async function ensureSession(): Promise<boolean> {
  if (!hasSession()) return false;
  if (expiresIn(cookie("nf_jwt")) > 120) return true;
  const { getUser, refreshSession } = await import("@netlify/identity");
  await getUser();
  await refreshSession();
  keepSignedIn();
  return expiresIn(cookie("nf_jwt")) > 0;
}

type Guest = { jobs: string[]; orders: { id: string; token: string }[] };
const KEY = "bb:guest";

function readGuest(): Guest {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { jobs: g.jobs ?? [], orders: g.orders ?? [] };
  } catch {
    return { jobs: [], orders: [] };
  }
}

function writeGuest(g: Guest) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ jobs: g.jobs.slice(-30), orders: g.orders.slice(-30) }));
  } catch {} // private browsing: nothing to keep
}

export function rememberCreation(jobId: string) {
  const g = readGuest();
  writeGuest({ ...g, jobs: [...g.jobs.filter((j) => j !== jobId), jobId] });
}

export function rememberOrder(id: string, token: string) {
  const g = readGuest();
  writeGuest({ ...g, orders: [...g.orders, { id, token }] });
}

/** After signing in: move this browser's models and orders to the account. */
export async function claimGuestWork() {
  const guest = readGuest();
  if (!guest.jobs.length && !guest.orders.length) return;
  try {
    const res = await fetch("/api/account/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(guest),
    });
    if (res.ok) localStorage.removeItem(KEY);
  } catch {} // kept for the next sign-in
}

/** Only ever go back to a page of this site. */
export function safeNext(next: string | null, fallback: string) {
  if (!next) return fallback;
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin && next.startsWith("/") ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
