"use client";

import { useActionState } from "react";

import { saveReadingGoalAction } from "@/lib/actions/reading-goal";
import { initialActionState } from "@/lib/validation";

import { Notice } from "../Notice";
import { SubmitButton } from "../SubmitButton";
import { useT } from "../i18n/LocaleProvider";
import { inputClass } from "../forms/Field";

export function ReadingGoalForm({ targetBooks }: { targetBooks?: number }) {
  const t = useT();
  const [state, formAction] = useActionState(
    saveReadingGoalAction,
    initialActionState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.status === "error" && state.message ? (
        <Notice tone="danger">{t(state.message, state.messageParams)}</Notice>
      ) : null}
      {state.status === "success" && state.message ? (
        <Notice tone="success">{t(state.message, state.messageParams)}</Notice>
      ) : null}
      <div>
        <label className="label" htmlFor="annual-reading-goal">
          {t("reader.annualGoalTarget")}
        </label>
        <input
          id="annual-reading-goal"
          name="targetBooks"
          type="number"
          min={1}
          max={300}
          step={1}
          defaultValue={targetBooks ?? ""}
          className={inputClass(state.status === "error")}
          required
        />
      </div>
      <div>
        <SubmitButton className="btn-primary btn-sm" pendingLabel="reader.annualGoalSaving">
          {t("reader.annualGoalSave")}
        </SubmitButton>
      </div>
    </form>
  );
}