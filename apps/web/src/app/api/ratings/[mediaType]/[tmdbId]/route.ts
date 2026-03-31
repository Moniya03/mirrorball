import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { mediaTypeEnum, ratingBodySchema } from "@/lib/shared/zod";
import { requireUserId } from "@/lib/auth/session";

export async function PUT(
  request: NextRequest,
  { params }: { params: { mediaType: string; tmdbId: string } }
) {
  const userId = await requireUserId();
  const parsed = ratingBodySchema.parse(await request.json());
  const mediaType = mediaTypeEnum.parse(params.mediaType.toUpperCase());
  const tmdbId = Number(params.tmdbId);
  const title = await prisma.titleRef.upsert({
    where: { tmdbId_mediaType: { tmdbId, mediaType } },
    update: {},
    create: { tmdbId, mediaType, title: "unknown" },
  });
  const rating = await prisma.rating.upsert({
    where: { userId_titleRefId: { userId, titleRefId: title.id } },
    update: { score: parsed.score },
    create: { userId, titleRefId: title.id, score: parsed.score },
  });
  return NextResponse.json(rating, { status: 200 });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { mediaType: string; tmdbId: string } }
) {
  const userId = await requireUserId();
  const mediaType = mediaTypeEnum.parse(params.mediaType.toUpperCase());
  const tmdbId = Number(params.tmdbId);
  const title = await prisma.titleRef.findUnique({
    where: { tmdbId_mediaType: { tmdbId, mediaType } },
  });
  if (!title) return NextResponse.json({ ok: true });
  await prisma.rating.deleteMany({
    where: { userId, titleRefId: title.id },
  });
  return NextResponse.json({ ok: true });
}
