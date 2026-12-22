// Figures for the admin dashboard, worked out from the order and creation records.

import "server-only";
import { admin, type User } from "@netlify/identity";
import type { Creation } from "./creations";
import { isTestOrder, type Order } from "./orders";

export const PERIODS = [7, 30, 90, 365];
export const readPeriod = (d: unknown) => (PERIODS.includes(Number(d)) ? Number(d) : 30);

const TZ = "Europe/Paris";
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const DAY = 86_400_000;

/** Start of the period: the first of its days, a little early to cover time zones. */
export const since = (days: number) => Date.now() - days * DAY;

const PAID = new Set(["paid", "submitted", "processing", "shipped", "needs_attention"]);
/** Real money came in for this order. */
export const isSale = (o: Order) => PAID.has(o.status) && !isTestOrder(o);
export const needsAction = (o: Order) => !isTestOrder(o) && (o.status === "paid" || o.status === "needs_attention");

export const tokensOf = (c: Creation) => (c.ai ? c.ai.inputTokens + c.ai.outputTokens : 0);

export function sum<T>(rows: T[], value: (row: T) => number | null | undefined) {
  return rows.reduce((n, r) => n + (value(r) ?? 0), 0);
}

export type Bucket = { key: string; revenue: number; creations: number; users: number; aiCost: number; tokens: number };

/** One row per day, or per month over a year. Days without activity are there too. */
export function timeline(days: number, orders: Order[], creations: Creation[], users: User[]): Bucket[] {
  const keyOf = (ms: number) => dayKey.format(ms).slice(0, days > 90 ? 7 : 10);
  const buckets = new Map<string, Bucket>();
  for (let i = days; i >= 0; i--) {
    const key = keyOf(Date.now() - i * DAY);
    if (!buckets.has(key)) buckets.set(key, { key, revenue: 0, creations: 0, users: 0, aiCost: 0, tokens: 0 });
  }
  for (const o of orders) if (isSale(o)) add(o.createdAt, "revenue", o.quote.priceEur);
  for (const c of creations) {
    add(c.createdAt, "creations", 1);
    add(c.createdAt, "aiCost", c.ai?.costUsd ?? 0);
    add(c.createdAt, "tokens", tokensOf(c));
  }
  for (const u of users) if (u.createdAt) add(Date.parse(u.createdAt), "users", 1);
  function add(ms: number, field: Exclude<keyof Bucket, "key">, n: number) {
    const b = buckets.get(keyOf(ms));
    if (b) b[field] += n;
  }
  return [...buckets.values()];
}

/** Every account, or null when Identity can't be read. */
export async function allUsers(): Promise<User[] | null> {
  try {
    const users: User[] = [];
    for (let page = 1; page <= 50; page++) {
      const batch = await admin.listUsers({ page, perPage: 100 });
      const known = new Set(users.map((u) => u.id));
      const fresh = batch.filter((u) => !known.has(u.id));
      users.push(...fresh);
      if (batch.length < 100 || fresh.length === 0) break;
    }
    return users;
  } catch (e) {
    console.error("could not list users", e);
    return null;
  }
}

export function groupBy<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const r of rows) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
  return groups;
}

export function format(lang: string) {
  const locale = lang === "en" ? "en-GB" : "fr-FR";
  const eur = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" });
  const usd = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });
  const int = new Intl.NumberFormat(locale);
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: TZ });
  const time = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: TZ });
  return {
    eur: (n: number | null | undefined) => (n == null ? "–" : eur.format(n)),
    usd: (n: number | null | undefined) => (n == null ? "–" : usd.format(n)),
    int: (n: number) => int.format(n),
    compact: (n: number) => compact.format(n),
    date: (ms: number) => date.format(ms),
    time: (ms: number) => time.format(ms),
  };
}

/** Does any of these texts contain the search? Ignores case and accents. */
export function matches(q: string, ...texts: (string | undefined)[]) {
  const flat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return flat(texts.filter(Boolean).join(" ")).includes(flat(q.trim()));
}
