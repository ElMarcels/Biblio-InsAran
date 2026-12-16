import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getStudyOwner, studyOwnerData, studyOwnerWhere } from "@/lib/study/auth";
import { createStudyNotebookSchema } from "@/lib/study/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const owner = await getStudyOwner();
  if (!owner) {
    return NextResponse.json({ error: "Inicia sesión para acceder a tus cuadernos." }, { status: 401 });
  }

  const notebooks = await prisma.studyNotebook.findMany({
    where: studyOwnerWhere(owner),
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: 50,
    include: {
      book: { select: { id: true, title: true, author: true } },
    },
  });
  return NextResponse.json({ notebooks });
}

export async function POST(request: Request) {
  const owner = await getStudyOwner();
  if (!owner) {
    return NextResponse.json({ error: "Inicia sesión para crear un cuaderno." }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = createStudyNotebookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Indica un título y un libro del catálogo." }, { status: 400 });
  }

  const book = await prisma.book.findUnique({
    where: { id: parsed.data.bookId },
    select: { id: true },
  });
  if (!book) return NextResponse.json({ error: "El libro ya no está en el catálogo." }, { status: 404 });

  const notebook = await prisma.studyNotebook.create({
    data: {
      title: parsed.data.title,
      bookId: book.id,
      ...studyOwnerData(owner),
    },
    include: {
      book: { select: { id: true, title: true, author: true, category: true, year: true, description: true, coverUrl: true } },
    },
  });
  return NextResponse.json({ notebook }, { status: 201 });
}