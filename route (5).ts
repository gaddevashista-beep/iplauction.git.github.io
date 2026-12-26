import { getRoomSnapshot } from "@/lib/auction";
import { errorResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    const snapshot = await getRoomSnapshot(code.toUpperCase(), token);
    return Response.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
