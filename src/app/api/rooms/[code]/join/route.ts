import { joinRoom } from "@/lib/auction";
import { errorResponse, readJson, requireString } from "@/lib/api";

export const dynamic = "force-dynamic";

type Body = { name: string; teamCode: string; token: string };

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const body = await readJson<Body>(req);
    const name = requireString(body.name, "Name", 24);
    const teamCode = requireString(body.teamCode, "Team");
    const token = requireString(body.token, "token", 80);
    await joinRoom(code.toUpperCase(), { name, teamCode, token });
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
