import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const body = await request.json();
  const updated = await prisma.watchlistEntry.update({
    where: { id: params.id },
    data: body,
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  await prisma.watchlistEntry.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
