import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { moodLogBodySchema } from "@/lib/shared/zod";
import { requireUserId } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const userId = await requireUserId();
  const data = await prisma.moodLog.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const userId = await requireUserId();
  const parsed = moodLogBodySchema.parse(await request.json());
  const entry = await prisma.moodLog.create({ data: { userId, ...parsed } });
  return NextResponse.json(entry, { status: 201 });
}
