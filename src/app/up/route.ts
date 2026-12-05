import { connection } from "next/server";
import { get } from "@/server/db";

// Health check for deploy.sh and monitoring: 200 when the app and its database answer.
export async function GET() {
  // node:sqlite is synchronous, so Next can't tell this reads live data: say so.
  await connection();
  const v = get<{ user_version: number }>("PRAGMA user_version");
  return new Response(`ok, schema ${v?.user_version ?? 0}\n`, {
    headers: { "content-type": "text/plain", "cache-control": "no-store" },
  });
}
