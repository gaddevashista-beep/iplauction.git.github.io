import { getAllPlayers } from "@/lib/auction";
import { errorResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const players = await getAllPlayers();
    return Response.json({ players });
  } catch (err) {
    return errorResponse(err);
  }
}
