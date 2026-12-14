"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { assertUser, AuthError } from "../auth";
import { recordAudit } from "../audit";
import {
  CONSERVATION_ISSUE_TYPES,
  CONSERVATION_REPORT_STATUSES,
  type ConservationReportStatus,
} from "../conservation";
import { prisma } from "../prisma";
import type { ActionState } from "../validation";

const UNAUTHORIZED: ActionState = {
  status: "error",
  message: "actions.sessionExpired",
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

const reportSchema = z.object({
  bookId: z.string().trim().min(1),
  type: z.enum(CONSERVATION_ISSUE_TYPES),
  description: z.string().trim().min(5).max(2000),
});

export async function createConservationReportAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let user;
  try {
    user = await assertUser();
  } catch (error) {
    if (error instanceof AuthError) return UNAUTHORIZED;
    throw error;
  }

  const parsed = reportSchema.safeParse({
    bookId: text(formData, "bookId"),
    type: text(formData, "type"),
    description: text(formData, "description"),
  });
  if (!parsed.success) {
    return { status: "error", message: "actions.reviewFieldsBeforeSave" };
  }

  const book = await prisma.book.findUnique({
    where: { id: parsed.data.bookId },
    select: { id: true, title: true },
  });
  if (!book) return { status: "error", message: "panel.conservation.bookMissing" };

  const report = await prisma.conservationReport.create({
    data: {
      ...parsed.data,
      createdById: user.id,
    },
  });
  await recordAudit({
    action: "CONSERVATION_REPORT_CREATE",
    entityType: "ConservationReport",
    entityId: report.id,
    summary: `Incidencia de conservación registrada para «${book.title}»`,
    userId: user.id,
  });

  revalidatePath("/panel/conservacion");
  revalidatePath("/panel");
  return { status: "success", message: "panel.conservation.reportCreated" };
}

export async function updateConservationReportStatusAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let user;
  try {
    user = await assertUser();
  } catch (error) {
    if (error instanceof AuthError) return UNAUTHORIZED;
    throw error;
  }

  const id = text(formData, "id").trim();
  const status = text(formData, "status");
  if (!id) return { status: "error", message: "panel.conservation.reportMissing" };
  if (!CONSERVATION_REPORT_STATUSES.includes(status as ConservationReportStatus)) {
    return { status: "error", message: "panel.conservation.invalidStatus" };
  }

  const report = await prisma.conservationReport.findUnique({
    where: { id },
    select: { id: true, book: { select: { title: true } } },
  });
  if (!report) return { status: "error", message: "panel.conservation.reportMissing" };

  const nextStatus = status as ConservationReportStatus;
  await prisma.conservationReport.update({
    where: { id },
    data: {
      status: nextStatus,
      resolvedAt: nextStatus === "RESOLVED" ? new Date() : null,
    },
  });
  await recordAudit({
    action: "CONSERVATION_REPORT_STATUS_UPDATE",
    entityType: "ConservationReport",
    entityId: report.id,
    summary: `Estado de conservación actualizado para «${report.book.title}»`,
    userId: user.id,
  });

  revalidatePath("/panel/conservacion");
  return { status: "success", message: "panel.conservation.statusSaved" };
}