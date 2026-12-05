import { after, connection, NextResponse } from "next/server";
import { z } from "zod";
import { kickAnalysis } from "@/server/analysis";
import { CaptureError, saveCapture } from "@/server/captures";
import { bearer, deviceForToken } from "@/server/devices";

// The Mac app sends each screenshot here: multipart/form-data with `meta` (JSON, see
// CaptureMeta in src/server/captures.ts) and `image` (a JPEG), and `Authorization: Bearer <token>`.
// 201 when stored, 200 when that client_id was already stored (a retry), 401 for a bad token.
export async function POST(req: Request) {
  await connection();
  const device = deviceForToken(bearer(req));
  if (!device) return NextResponse.json({ error: "Unknown or revoked device token" }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const image = form?.get("image");
  const metaText = form?.get("meta");
  if (!(image instanceof File) || typeof metaText !== "string") {
    return NextResponse.json({ error: "Send multipart fields `meta` (JSON) and `image` (file)" }, { status: 400 });
  }
  let meta: unknown;
  try {
    meta = JSON.parse(metaText);
  } catch {
    return NextResponse.json({ error: "`meta` is not JSON" }, { status: 400 });
  }
  try {
    const { capture, created } = saveCapture(device, meta, {
      mime: image.type,
      data: new Uint8Array(await image.arrayBuffer()),
    });
    // Describe it with AI once the Mac has its answer (no-op when analysis is off or already running).
    if (created) after(() => void kickAnalysis());
    return NextResponse.json({ id: capture.id }, { status: created ? 201 : 200 });
  } catch (err) {
    if (err instanceof z.ZodError) return NextResponse.json({ error: err.issues[0]?.message }, { status: 400 });
    if (err instanceof CaptureError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
