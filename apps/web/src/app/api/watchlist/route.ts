import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { watchlistBodySchema } from "@/lib/shared/zod";

export async function GET(request: NextRequest) {
  const data = await prisma.watchlistEntry.findMany({
    include: { title: true },
    take: 20,
  });
  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = watchlistBodySchema.parse(body);
  const { tmdbId, mediaType, ...rest } = parsed;
  const title = await prisma.titleRef.upsert({
    where: { tmdbId_mediaType: { tmdbId, mediaType } },
    update: {},
    create: { tmdbId, mediaType, title: "unknown" },
  });
  const entry = await prisma.watchlistEntry.upsert({
    where: {
      userId_titleRefId: { userId: "dev", titleRefId: title.id },
    },
    update: rest,
    create: { userId: "dev", titleRefId: title.id, ...rest },
  });
  return NextResponse.json(entry, { status: 201 });
}
