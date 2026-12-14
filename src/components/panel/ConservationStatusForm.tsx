"use client";

import { useActionState } from "react";

import { updateConservationReportStatusAction } from "@/lib/actions/conservation";
import {
  CONSERVATION_REPORT_STATUSES,
  type ConservationReportStatus,
} from "@/lib/conservation";
import type { TranslationKey } from "@/lib/i18n/translate";
import { initialActionState } from "@/lib/validation";

import { Notice } from "../Notice";
import { useT } from "../i18n/LocaleProvider";

const STATUS_LABELS: Record<ConservationReportStatus, TranslationKey> = {
  OPEN: "panel.conservation.status.OPEN",
  IN_PROGRESS: "panel.conservation.status.IN_PROGRESS",
  RESOLVED: "panel.conservation.status.RESOLVED",
};

export function ConservationStatusForm({
  id,
  status,
}: {
  id: string;
  status: ConservationReportStatus;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(
    updateConservationReportStatusAction,
    initialActionState,
  );

  return (
    <div className="flex flex-col items-start gap-2">
      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <label className="sr-only" htmlFor={`conservation-status-${id}`}>
          {t("panel.conservation.statusLabel")}
        </label>
        <select
          id={`conservation-status-${id}`}
          name="status"
          defaultValue={status}
          className="input min-w-40"
        >
          {CONSERVATION_REPORT_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(STATUS_LABELS[value])}
            </option>
          ))}
        </select>
        <button type="submit" disabled={pending} className="btn-outline btn-sm">
          {pending ? t("panel.conservation.saving") : t("panel.conservation.updateStatus")}
        </button>
      </form>
      {state.status === "error" && state.message ? (
        <Notice tone="danger">{t(state.message, state.messageParams)}</Notice>
      ) : null}
      {state.status === "success" && state.message ? (
        <Notice tone="success">{t(state.message, state.messageParams)}</Notice>
      ) : null}
    </div>
  );
}