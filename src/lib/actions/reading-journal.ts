"use server";

import { revalidatePath } from "next/cache";

import { getCurrentReader } from "../reader-auth";
import { prisma } from "../prisma";
import {
  fieldErrors,
  readingJournalSchema,
  type ActionState,
} from "../validation";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function saveReadingJournalAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const reader = await getCurrentReader();
  if (!reader) return { status: "error", message: "actions.sessionExpired" };
  if (reader.pinMustChange) {
    return { status: "error", message: "reader.changePinFirst" };
  }

  const parsed = readingJournalSchema.safeParse({
    bookId: text(formData, "bookId"),
    status: text(formData, "status"),
    progress: text(formData, "progress"),
    notes: text(formData, "notes"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "actions.reviewFieldsBeforeSave",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const book = await prisma.book.findUnique({
    where: { id: parsed.data.bookId },
    select: { id: true },
  });
  if (!book) return { status: "error", message: "actions.bookGone" };

  const where = {
    readerId_bookId: { readerId: reader.id, bookId: book.id },
  };
  const existing = await prisma.readingJournal.findUnique({ where });
  const now = new Date();
  const status = parsed.data.status;
  const progress = status === "FINISHED" ? 100 : parsed.data.progress;
  const notes = parsed.data.notes ?? null;

  await prisma.readingJournal.upsert({
    where,
    create: {
      readerId: reader.id,
      bookId: book.id,
      status,
      progress,
      notes,
      startedAt: now,
      finishedAt: status === "FINISHED" ? now : null,
    },
    update: {
      status,
      progress,
      notes,
      finishedAt:
        status === "FINISHED" ? (existing?.finishedAt ?? now) : null,
    },
  });

  revalidatePath("/mi-biblioteca/diario");
  revalidatePath(`/libro/${book.id}`);
  return { status: "success", message: "reader.readingSaved" };
}