import { createRoom, AuctionError } from "@/lib/auction";
import { errorResponse, readJson, requireString } from "@/lib/api";

export const dynamic = "force-dynamic";

type Body = { mode: string; name: string; teamCode: string; token: string; poolSize?: number };

export async function POST(req: Request) {
  try {
    const body = await readJson<Body>(req);
    const mode = requireString(body.mode, "mode");
    if (mode !== "ai" && mode !== "friends") throw new AuctionError("Invalid mode");
    const name = requireString(body.name, "Name", 24);
    const teamCode = requireString(body.teamCode, "Team");
    const token = requireString(body.token, "token", 80);
    const poolSize = typeof body.poolSize === "number" ? body.poolSize : 0;
    const { code } = await createRoom({ mode, name, teamCode, token, poolSize });
    return Response.json({ code });
  } catch (err) {
    return errorResponse(err);
  }
}
