import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getStudyOwner, studyOwnerWhere } from "@/lib/study/auth";
import { createStudySourceSchema } from "@/lib/study/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const owner = await getStudyOwner();
  if (!owner) return NextResponse.json({ error: "Inicia sesión para añadir fuentes." }, { status: 401 });
  const { id } = await params;
  const notebook = await prisma.studyNotebook.findFirst({
    where: { id, ...studyOwnerWhere(owner) },
    select: { id: true },
  });
  if (!notebook) return NextResponse.json({ error: "No se encuentra ese cuaderno." }, { status: 404 });

  const body: unknown = await request.json().catch(() => null);
  const parsed = createStudySourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Indica un título y un texto de hasta 12.000 caracteres." }, { status: 400 });
  }

  const sourceCount = await prisma.studySource.count({ where: { notebookId: notebook.id } });
  if (sourceCount >= 20) {
    return NextResponse.json({ error: "Cada cuaderno admite un máximo de 20 fuentes." }, { status: 409 });
  }

  const source = await prisma.studySource.create({
    data: { ...parsed.data, notebookId: notebook.id },
  });
  await prisma.studyNotebook.update({ where: { id: notebook.id }, data: { updatedAt: new Date() } });
  return NextResponse.json({ source }, { status: 201 });
}