import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getStudyOwner, studyOwnerWhere } from "@/lib/study/auth";
import { updateStudySourceSchema } from "@/lib/study/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const owner = await getStudyOwner();
  if (!owner) return NextResponse.json({ error: "Inicia sesión para editar fuentes." }, { status: 401 });
  const { id } = await params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = updateStudySourceSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "La selección de fuente no es válida." }, { status: 400 });

  const where = { id, notebook: { is: studyOwnerWhere(owner) } };
  const updated = await prisma.studySource.updateMany({ where, data: parsed.data });
  if (updated.count === 0) return NextResponse.json({ error: "No se encuentra esa fuente." }, { status: 404 });

  const source = await prisma.studySource.findFirst({ where });
  if (source) {
    await prisma.studyNotebook.update({ where: { id: source.notebookId }, data: { updatedAt: new Date() } });
  }
  return NextResponse.json({ source });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const owner = await getStudyOwner();
  if (!owner) return NextResponse.json({ error: "Inicia sesión para eliminar fuentes." }, { status: 401 });
  const { id } = await params;
  const source = await prisma.studySource.findFirst({
    where: { id, notebook: { is: studyOwnerWhere(owner) } },
    select: { id: true, notebookId: true },
  });
  if (!source) return NextResponse.json({ error: "No se encuentra esa fuente." }, { status: 404 });

  await prisma.studySource.delete({ where: { id: source.id } });
  await prisma.studyNotebook.update({ where: { id: source.notebookId }, data: { updatedAt: new Date() } });
  return NextResponse.json({ deletedId: source.id });
}