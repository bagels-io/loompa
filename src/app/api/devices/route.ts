import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { createDevice, listDevices } from "@/server/devices";
import { env } from "@/server/env";
import { currentUser } from "@/server/user";

/** Whose devices: the signed-in user, or "local" when the app runs without SSO (GATE=none or key). */
async function owner() {
  return (await currentUser())?.email ?? (env().GATE !== "sso" ? "local" : null);
}

export async function GET() {
  await connection();
  const email = await owner();
  if (!email) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json({ devices: listDevices(email) });
}

// Connect a Mac: returns its token once, and a loompa:// link that hands it to the app.
export async function POST(req: Request) {
  await connection();
  const email = await owner();
  if (!email) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  try {
    const { device, token } = createDevice(email, body);
    const server = env().APP_URL ?? new URL(req.url).origin;
    const pairUrl = `loompa://pair?${new URLSearchParams({ server, token })}`;
    return NextResponse.json({ device, token, pair_url: pairUrl }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) return NextResponse.json({ error: err.issues[0]?.message }, { status: 400 });
    throw err;
  }
}
