import "server-only";

import { z } from "zod";

import { prisma } from "../../prisma";
import type { AssistantActor, AssistantTool } from "../types";
import { clip } from "./helpers";

type GroupAssistantActor = Extract<AssistantActor, { scope: "READER" | "STAFF" }>;

export function groupTools(
  actor: GroupAssistantActor,
  currentGroupId?: string,
): AssistantTool[] {
  return [
    {
      name: "preparar_sesion_lectura",
      description:
        "Prepara contexto verificado para crear una sesión de club de lectura con agenda, preguntas y una actividad. Si se indica un grupo, comprueba la membresía; limita cualquier pregunta al capítulo indicado y no inventes hechos del libro.",
      parameters: z.object({
        bookTitle: z.string().trim().min(1).max(180),
        groupId: z.string().trim().max(60).optional(),
        durationMinutes: z.number().int().min(15).max(120).optional(),
        chaptersRead: z.string().trim().max(100).optional(),
        focus: z.enum(["debate", "creatividad", "reflexion"]).optional(),
      }),
      async execute(args) {
        const groupId =
          typeof args.groupId === "string" && args.groupId.trim()
            ? args.groupId.trim()
            : currentGroupId;
        let groupName: string | null = null;

        if (groupId) {
          const membershipWhere =
            actor.scope === "READER"
              ? { readerId: actor.readerId }
              : { userId: actor.userId };
          const group = await prisma.group.findFirst({
            where: { id: groupId, members: { some: membershipWhere } },
            select: { name: true },
          });
          if (!group) {
            return {
              result: {
                ok: false,
                error: "No se puede utilizar ese grupo desde esta cuenta.",
              },
            };
          }
          groupName = group.name;
        }

        const bookTitle = String(args.bookTitle).trim();
        const book = await prisma.book.findFirst({
          where: { title: { equals: bookTitle, mode: "insensitive" } },
          select: {
            title: true,
            author: true,
            category: true,
            description: true,
          },
        });

        return {
          result: {
            ok: true,
            groupName,
            book: book
              ? {
                  foundInCatalog: true,
                  title: book.title,
                  author: book.author,
                  category: book.category,
                  description: clip(book.description, 900),
                }
              : {
                  foundInCatalog: false,
                  requestedTitle: bookTitle,
                  note:
                    "No hay coincidencia exacta en el catálogo. No inventes la trama; pide contexto a la persona o formula preguntas generales basadas solo en lo que proporcionó.",
                },
            session: {
              durationMinutes:
                typeof args.durationMinutes === "number"
                  ? args.durationMinutes
                  : 45,
              chaptersRead:
                typeof args.chaptersRead === "string" && args.chaptersRead
                  ? args.chaptersRead
                  : null,
              focus: args.focus ?? "debate",
            },
          },
        };
      },
    },
  ];
}