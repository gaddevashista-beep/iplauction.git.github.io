import { AuctionError } from "./auction";

export function errorResponse(err: unknown): Response {
  if (err instanceof AuctionError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  console.error(err);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}

export async function readJson<T>(req: Request): Promise<Partial<T>> {
  try {
    return (await req.json()) as Partial<T>;
  } catch {
    return {};
  }
}

export function requireString(value: unknown, field: string, max = 64): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new AuctionError(`${field} is required`);
  }
  return value.trim().slice(0, max);
}
