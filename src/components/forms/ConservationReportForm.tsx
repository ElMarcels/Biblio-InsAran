"use client";

import { useActionState } from "react";

import { createConservationReportAction } from "@/lib/actions/conservation";
import {
  CONSERVATION_ISSUE_TYPES,
  type ConservationIssueType,
} from "@/lib/conservation";
import type { TranslationKey } from "@/lib/i18n/translate";
import { initialActionState } from "@/lib/validation";

import { Notice } from "../Notice";
import { useT } from "../i18n/LocaleProvider";

const ISSUE_LABELS: Record<ConservationIssueType, TranslationKey> = {
  DAMAGE: "panel.conservation.issue.DAMAGE",
  REPAIR: "panel.conservation.issue.REPAIR",
  LOST: "panel.conservation.issue.LOST",
  REPLACEMENT: "panel.conservation.issue.REPLACEMENT",
};

export function ConservationReportForm({
  books,
}: {
  books: Array<{ id: string; title: string; recordNumber: string | null }>;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(
    createConservationReportAction,
    initialActionState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div>
        <label className="label" htmlFor="conservation-book">
          {t("panel.conservation.book")}
        </label>
        <select
          id="conservation-book"
          name="bookId"
          className="input"
          required
          defaultValue=""
        >
          <option value="" disabled>
            {t("panel.conservation.chooseBook")}
          </option>
          {books.map((book) => (
            <option key={book.id} value={book.id}>
              {book.title}
              {book.recordNumber ? ` · ${book.recordNumber}` : ""}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="conservation-type">
          {t("panel.conservation.issueType")}
        </label>
        <select id="conservation-type" name="type" className="input" required>
          {CONSERVATION_ISSUE_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(ISSUE_LABELS[type])}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="conservation-description">
          {t("panel.conservation.description")}
        </label>
        <textarea
          id="conservation-description"
          name="description"
          className="input min-h-28 resize-y"
          required
          minLength={5}
          maxLength={2000}
          placeholder={t("panel.conservation.descriptionHint")}
        />
      </div>

      <button type="submit" disabled={pending || books.length === 0} className="btn-primary self-start">
        {pending ? t("panel.conservation.saving") : t("panel.conservation.createReport")}
      </button>

      {state.status === "error" && state.message ? (
        <Notice tone="danger">{t(state.message, state.messageParams)}</Notice>
      ) : null}
      {state.status === "success" && state.message ? (
        <Notice tone="success">{t(state.message, state.messageParams)}</Notice>
      ) : null}
    </form>
  );
}