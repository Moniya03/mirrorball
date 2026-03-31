import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { mediaTypeEnum } from "@/lib/shared/zod";
import { requireUserId } from "@/lib/auth/session";

export async function PUT(
  request: NextRequest,
  { params }: { params: { mediaType: string; tmdbId: string } }
) {
  const userId = await requireUserId();
  const mediaType = mediaTypeEnum.parse(params.mediaType.toUpperCase());
  const tmdbId = Number(params.tmdbId);
  const body = await request.json();
  const title = await prisma.titleRef.upsert({
    where: { tmdbId_mediaType: { tmdbId, mediaType } },
    update: {},
    create: { tmdbId, mediaType, title: "unknown" },
  });
  const review = await prisma.review.upsert({
    where: { userId_titleRefId: { userId, titleRefId: title.id } },
    update: body,
    create: { userId, titleRefId: title.id, ...body },
  });
  return NextResponse.json(review);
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
  if (title) {
    await prisma.review.deleteMany({ where: { userId, titleRefId: title.id } });
  }
  return NextResponse.json({ ok: true });
}
