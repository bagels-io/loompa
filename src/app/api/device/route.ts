import { connection, NextResponse } from "next/server";
import { bearer, deviceForToken } from "@/server/devices";

// The Mac app asks who it is connected as (`Authorization: Bearer <token>`).
export async function GET(req: Request) {
  await connection();
  const device = deviceForToken(bearer(req));
  if (!device) return NextResponse.json({ error: "Unknown or revoked device token" }, { status: 401 });
  return NextResponse.json({ id: device.id, name: device.name, email: device.user_email });
}
