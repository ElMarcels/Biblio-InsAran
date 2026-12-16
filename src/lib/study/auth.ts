import "server-only";

import type { Prisma } from "@prisma/client";

import { getCurrentUser } from "@/lib/auth";
import { getCurrentReader } from "@/lib/reader-auth";

export type StudyOwner =
  | { kind: "reader"; ownerReaderId: string; key: string }
  | { kind: "user"; ownerUserId: string; key: string };

export async function getStudyOwner(): Promise<StudyOwner | null> {
  const user = await getCurrentUser();
  if (user) return { kind: "user", ownerUserId: user.id, key: `user:${user.id}` };

  const reader = await getCurrentReader();
  return reader
    ? { kind: "reader", ownerReaderId: reader.id, key: `reader:${reader.id}` }
    : null;
}

export function studyOwnerWhere(owner: StudyOwner): Prisma.StudyNotebookWhereInput {
  return owner.kind === "reader"
    ? { ownerReaderId: owner.ownerReaderId }
    : { ownerUserId: owner.ownerUserId };
}

export function studyOwnerData(owner: StudyOwner) {
  return owner.kind === "reader"
    ? { ownerReaderId: owner.ownerReaderId }
    : { ownerUserId: owner.ownerUserId };
}