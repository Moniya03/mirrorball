import { NextRequest, NextResponse } from "next/server";
import { cachedTmdb } from "@/lib/tmdb/client";

export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  const searchParams = request.nextUrl.searchParams;
  const result = await cachedTmdb(`/${params.path.join("/")}`, searchParams);
  return NextResponse.json(result);
}
