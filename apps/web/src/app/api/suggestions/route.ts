import { NextRequest, NextResponse } from "next/server";
import { suggestBodySchema } from "@/lib/shared/zod";
import { requireUserId } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  const userId = await requireUserId();
  const payload = suggestBodySchema.parse(await request.json());
  const internalUrl = process.env.FASTAPI_INTERNAL_URL;
  if (!internalUrl)
    return NextResponse.json({ error: "Missing backend URL" }, { status: 500 });
  const res = await fetch(internalUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-User-Id": userId,
      "X-Service-Key": process.env.FASTAPI_SHARED_SECRET ?? "",
    },
    body: JSON.stringify({ ...payload, userId }),
  });
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
