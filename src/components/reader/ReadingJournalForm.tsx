"use client";

import { useActionState } from "react";

import { saveReadingJournalAction } from "@/lib/actions/reading-journal";
import { initialActionState } from "@/lib/validation";

import { Notice } from "../Notice";
import { SubmitButton } from "../SubmitButton";
import { useT } from "../i18n/LocaleProvider";
import { inputClass } from "../forms/Field";

export function ReadingJournalForm({
  bookId,
  status,
  progress,
  notes,
}: {
  bookId: string;
  status: "STARTED" | "FINISHED";
  progress: number;
  notes: string;
}) {
  const t = useT();
  const [state, formAction] = useActionState(
    saveReadingJournalAction,
    initialActionState,
  );
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4 border-t border-hairline bg-paper p-4">
      <input type="hidden" name="bookId" value={bookId} />
      {state.status === "error" && state.message ? (
        <Notice tone="danger">{t(state.message, state.messageParams)}</Notice>
      ) : null}
      {state.status === "success" && state.message ? (
        <Notice tone="success">{t(state.message, state.messageParams)}</Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`reading-status-${bookId}`}>
            {t("reader.readingStatus")}
          </label>
          <select
            id={`reading-status-${bookId}`}
            name="status"
            defaultValue={status}
            className={inputClass(Boolean(errors.status))}
            aria-invalid={Boolean(errors.status)}
          >
            <option value="STARTED">{t("reader.readingStarted")}</option>
            <option value="FINISHED">{t("reader.readingFinished")}</option>
          </select>
          {errors.status ? <p className="error-text">{t(errors.status)}</p> : null}
        </div>
        <div>
          <label className="label" htmlFor={`reading-progress-${bookId}`}>
            {t("reader.readingProgress")}
          </label>
          <div className="flex items-center gap-2">
            <input
              id={`reading-progress-${bookId}`}
              name="progress"
              type="number"
              min={0}
              max={100}
              step={1}
              defaultValue={progress}
              className={inputClass(Boolean(errors.progress))}
              aria-invalid={Boolean(errors.progress)}
              required
            />
            <span className="text-[13px] text-ink-faint">%</span>
          </div>
          {errors.progress ? <p className="error-text">{t(errors.progress)}</p> : null}
        </div>
      </div>

      <div>
        <label className="label" htmlFor={`reading-notes-${bookId}`}>
          {t("reader.readingNotes")}
        </label>
        <textarea
          id={`reading-notes-${bookId}`}
          name="notes"
          defaultValue={notes}
          className={`${inputClass(Boolean(errors.notes))} min-h-20 resize-y`}
          maxLength={2000}
        />
        {errors.notes ? <p className="error-text">{t(errors.notes)}</p> : null}
      </div>

      <div>
        <SubmitButton className="btn-primary btn-sm" pendingLabel="reader.savingReading">
          {t("reader.saveReading")}
        </SubmitButton>
      </div>
    </form>
  );
}

export function StartReadingButton({ bookId }: { bookId: string }) {
  const t = useT();
  const [state, formAction] = useActionState(
    saveReadingJournalAction,
    initialActionState,
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={formAction}>
        <input type="hidden" name="bookId" value={bookId} />
        <input type="hidden" name="status" value="STARTED" />
        <input type="hidden" name="progress" value="0" />
        <input type="hidden" name="notes" value="" />
        <SubmitButton className="btn-outline btn-sm" pendingLabel="reader.startingReading">
          {t("reader.startReading")}
        </SubmitButton>
      </form>
      {state.status === "error" && state.message ? (
        <Notice tone="danger">{t(state.message, state.messageParams)}</Notice>
      ) : null}
    </div>
  );
}