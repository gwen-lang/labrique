// Who is signed in (Netlify Identity), and who is the admin.
//
// The admin is an Identity user with the role "admin". Only the owner of the
// Netlify project can give that role (Identity > Users > the user > Roles);
// people can't set it on themselves.

import "server-only";
import { admin, getUser } from "@netlify/identity";
import { connection } from "next/server";
import { cache } from "react";

export type CurrentUser = { id: string; email: string; name?: string };

type Session = CurrentUser & { roles: string[] };

/**
 * The session, checked against the account itself: the token alone stays valid
 * for up to an hour after a new name, a role change or a deleted account.
 */
const session = cache(async (): Promise<Session | null> => {
  await connection();
  try {
    const user = await getUser();
    if (!user) return null;
    try {
      const fresh = await admin.getUser(user.id);
      return { id: fresh.id, email: fresh.email ?? "", name: fresh.name, roles: fresh.roles ?? [] };
    } catch (e) {
      if ((e as { status?: number }).status === 404) return null; // account deleted
      // Identity can't be asked: still signed in, but never as the admin.
      console.error("could not read the account", e);
      return { id: user.id, email: user.email ?? "", name: user.name, roles: [] };
    }
  } catch (e) {
    console.error("could not read the session", e);
    return null;
  }
});

export async function currentUser(): Promise<CurrentUser | null> {
  const s = await session();
  return s && { id: s.id, email: s.email, name: s.name };
}

/** The signed-in user if they are an admin, or null. Any doubt means null. */
export async function currentAdmin(): Promise<CurrentUser | null> {
  return (await session())?.roles.includes("admin") ? currentUser() : null;
}

/** Refuse requests sent by another site using the visitor's session (CSRF). */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
