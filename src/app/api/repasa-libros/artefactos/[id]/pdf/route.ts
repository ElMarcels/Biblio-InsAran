import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getStudyOwner, studyOwnerWhere } from "@/lib/study/auth";
import { createStudyPdf } from "@/lib/study/pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const owner = await getStudyOwner();
  if (!owner) return NextResponse.json({ error: "Inicia sesión para descargar el material." }, { status: 401 });
  const { id } = await params;

  const artifact = await prisma.studyArtifact.findFirst({
    where: {
      id,
      notebook: { is: studyOwnerWhere(owner) },
    },
    include: {
      notebook: {
        select: {
          title: true,
          book: { select: { title: true, author: true } },
        },
      },
    },
  });
  if (!artifact) return NextResponse.json({ error: "No se encuentra ese material." }, { status: 404 });

  const isCatalan = ["Resum", "Qüestionari", "Targetes d'estudi", "Guia de lectura"].includes(artifact.title);
  const bytes = await createStudyPdf({
    title: artifact.title,
    type: artifact.type,
    content: artifact.content,
    notebookTitle: artifact.notebook.title,
    bookTitle: artifact.notebook.book?.title,
    author: artifact.notebook.book?.author,
    createdAt: artifact.createdAt,
    locale: isCatalan ? "ca" : "es",
  });

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="repasa-${artifact.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}