import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getStudyOwner, studyOwnerWhere } from "@/lib/study/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function printableText(value: string): string {
  return value
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\xFF\n\r\t]/g, " ");
}

function wrapLine(text: string, font: PDFFont, size: number, width: number) {
  const words = printableText(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= width || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const owner = await getStudyOwner();
  if (!owner) return NextResponse.json({ error: "Inicia sesión para descargar el material." }, { status: 401 });
  const { id } = await params;

  const artifact = await prisma.studyArtifact.findFirst({
    where: {
      id,
      notebook: { is: studyOwnerWhere(owner) },
    },
  });
  if (!artifact) return NextResponse.json({ error: "No se encuentra ese material." }, { status: 404 });

  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageSize: [number, number] = [595.28, 841.89];
  const margin = 52;
  const contentWidth = pageSize[0] - margin * 2;
  let page = pdf.addPage(pageSize);
  let y = pageSize[1] - margin;

  page.drawText(printableText(artifact.title), {
    x: margin,
    y,
    size: 20,
    font: bold,
    color: rgb(0.13, 0.16, 0.2),
  });
  y -= 34;

  const plainContent = artifact.content
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/[*`]/g, "")
    .replace(/^\s*[-*+]\s+/gm, "- ");

  for (const paragraph of plainContent.split(/\r?\n/)) {
    if (!paragraph.trim()) {
      y -= 9;
      continue;
    }
    const heading = /^\s*\d+[.)]\s/.test(paragraph) || /^\s*•\s/.test(paragraph);
    for (const line of wrapLine(paragraph, regular, 10.5, contentWidth)) {
      if (y < margin + 18) {
        page = pdf.addPage(pageSize);
        y = pageSize[1] - margin;
      }
      page.drawText(line, {
        x: margin,
        y,
        size: 10.5,
        font: heading ? bold : regular,
        color: rgb(0.15, 0.17, 0.2),
        maxWidth: contentWidth,
      });
      y -= 15;
    }
  }

  const bytes = await pdf.save();
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="repasa-${artifact.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}