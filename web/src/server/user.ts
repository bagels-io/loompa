import { headers } from "next/headers";

export type User = { email: string; name: string };

/** Who is signed in (GATE=sso), or null when the app is open (GATE=none). */
export async function currentUser(): Promise<User | null> {
  const h = await headers();
  const email = h.get("x-auth-user");
  return email ? { email, name: h.get("x-auth-name") || email } : null;
}
