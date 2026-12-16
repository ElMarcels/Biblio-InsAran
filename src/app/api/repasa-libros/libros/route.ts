import { NextResponse } from "next/server";

import { getStudyOwner } from "@/lib/study/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await getStudyOwner())) {
    return NextResponse.json({ error: "Inicia sesión para consultar el catálogo." }, { status: 401 });
  }

  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) ?? "";
  const books = await prisma.book.findMany({
    where: query
      ? {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { author: { contains: query, mode: "insensitive" } },
            { isbn: { contains: query, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: [{ title: "asc" }, { id: "asc" }],
    take: 16,
    select: {
      id: true,
      title: true,
      author: true,
      category: true,
      year: true,
      description: true,
      coverUrl: true,
    },
  });

  return NextResponse.json({ books });
}