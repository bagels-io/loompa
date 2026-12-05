import { headers } from "next/headers";

export type User = { email: string; name: string };

/** Who is signed in (GATE=sso), or null when the app is open (GATE=none). */
export async function currentUser(): Promise<User | null> {
  const h = await headers();
  const email = h.get("x-auth-user");
  return email ? { email, name: h.get("x-auth-name") || email } : null;
}

/** Whose data to show: the signed-in user, or "local" when there is no per-user login (key or none). */
export async function ownerEmail(): Promise<string | null> {
  const { env } = await import("./env");
  return (await currentUser())?.email ?? (env().GATE !== "sso" ? "local" : null);
}
