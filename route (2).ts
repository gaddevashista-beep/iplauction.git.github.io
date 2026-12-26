import { placeBid } from "@/lib/auction";
import { errorResponse, readJson, requireString } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const body = await readJson<{ token: string; amount?: number }>(req);
    const token = requireString(body.token, "token", 80);
    const amount = typeof body.amount === "number" && Number.isFinite(body.amount) ? Math.round(body.amount) : undefined;
    await placeBid(code.toUpperCase(), token, amount);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
