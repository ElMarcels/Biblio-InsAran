import { redirect } from "next/navigation";

import { RepasaLibrosClient } from "@/components/study/RepasaLibrosClient";
import { isAssistantEnabled } from "@/lib/ai/config";
import { getT } from "@/lib/i18n/server";
import { getStudyOwner } from "@/lib/study/auth";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("repasa.title") };
}

export default async function RepasaLibrosPage() {
  const owner = await getStudyOwner();
  if (!owner) redirect("/mi-biblioteca");

  return <RepasaLibrosClient assistantEnabled={isAssistantEnabled()} />;
}