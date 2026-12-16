import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getStudyOwner, studyOwnerWhere } from "@/lib/study/auth";
import { updateStudyNotebookSchema } from "@/lib/study/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const owner = await getStudyOwner();
  if (!owner) return NextResponse.json({ error: "Inicia sesión para acceder al cuaderno." }, { status: 401 });
  const { id } = await params;

  const notebook = await prisma.studyNotebook.findFirst({
    where: { id, ...studyOwnerWhere(owner) },
    include: {
      book: { select: { id: true, title: true, author: true, category: true, year: true, description: true, coverUrl: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 80 },
      artifacts: { orderBy: { createdAt: "desc" }, take: 40 },
      sources: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!notebook) return NextResponse.json({ error: "No se encuentra ese cuaderno." }, { status: 404 });

  return NextResponse.json({
    notebook: {
      ...notebook,
      messages: notebook.messages.reverse(),
      artifacts: notebook.artifacts.reverse(),
    },
  });
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const owner = await getStudyOwner();
  if (!owner) return NextResponse.json({ error: "Inicia sesión para editar el cuaderno." }, { status: 401 });
  const { id } = await params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = updateStudyNotebookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Revisa el título, la memoria y los parámetros del cuaderno." }, { status: 400 });
  }

  const result = await prisma.studyNotebook.updateMany({
    where: { id, ...studyOwnerWhere(owner) },
    data: parsed.data,
  });
  if (result.count === 0) return NextResponse.json({ error: "No se encuentra ese cuaderno." }, { status: 404 });

  const notebook = await prisma.studyNotebook.findFirst({
    where: { id, ...studyOwnerWhere(owner) },
    include: {
      book: { select: { id: true, title: true, author: true, category: true, year: true, description: true, coverUrl: true } },
    },
  });
  return NextResponse.json({ notebook });
}