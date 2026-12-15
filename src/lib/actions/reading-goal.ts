"use server";

import { revalidatePath } from "next/cache";

import { getCurrentReader } from "../reader-auth";
import { prisma } from "../prisma";
import type { ActionState } from "../validation";

export async function saveReadingGoalAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const reader = await getCurrentReader();
  if (!reader) return { status: "error", message: "actions.sessionExpired" };
  if (reader.pinMustChange) {
    return { status: "error", message: "reader.changePinFirst" };
  }

  const targetBooks = Number(formData.get("targetBooks"));
  if (!Number.isInteger(targetBooks) || targetBooks < 1 || targetBooks > 300) {
    return { status: "error", message: "reader.annualGoalInvalid" };
  }

  const year = new Date().getFullYear();
  await prisma.readingGoal.upsert({
    where: { readerId_year: { readerId: reader.id, year } },
    create: { readerId: reader.id, year, targetBooks },
    update: { targetBooks },
  });

  revalidatePath("/mi-biblioteca/anio-lector");
  return { status: "success", message: "reader.annualGoalSaved" };
}