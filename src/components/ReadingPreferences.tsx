"use client";

import { useState } from "react";

import {
  applyReadingPreferences,
  DEFAULT_READING_PREFERENCES,
  normalizeReadingPreferences,
  READING_PREFERENCES_KEY,
  type ReadingPreferences as Preferences,
} from "@/lib/reading-preferences";

import { useT } from "./i18n/LocaleProvider";

const SIZE_STEPS = ["normal", "large", "larger"] as const;

export function ReadingPreferences() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [preferences, setPreferences] = useState<Preferences>(() => {
    if (typeof window === "undefined") return DEFAULT_READING_PREFERENCES;
    try {
      const saved = window.localStorage.getItem(READING_PREFERENCES_KEY);
      return saved
        ? normalizeReadingPreferences(JSON.parse(saved))
        : DEFAULT_READING_PREFERENCES;
    } catch {
      return DEFAULT_READING_PREFERENCES;
    }
  });

  const update = (patch: Partial<Preferences>) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    applyReadingPreferences(next);
    try {
      localStorage.setItem(READING_PREFERENCES_KEY, JSON.stringify(next));
    } catch {
      // Si el almacenamiento está bloqueado, los controles siguen activos durante esta visita.
    }
  };

  const changeSize = (direction: -1 | 1) => {
    const current = SIZE_STEPS.indexOf(preferences.size);
    const next = SIZE_STEPS[Math.max(0, Math.min(SIZE_STEPS.length - 1, current + direction))];
    update({ size: next });
  };

  return (
    <div className="relative">
      <button
        type="button"
        className="btn-outline btn-sm px-2"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t("accessibility.openSettings")}
        title={t("accessibility.openSettings")}
        onClick={() => setOpen((value) => !value)}
      >
        A<span aria-hidden="true">±</span>
      </button>
      {open ? (
        <section
          role="dialog"
          aria-label={t("accessibility.title")}
          className="absolute right-0 top-full z-50 mt-2 w-72 border-2 border-line bg-surface p-4 text-left shadow-xl"
        >
          <h2 className="font-display text-[17px] font-bold">{t("accessibility.title")}</h2>

          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-[13px] font-semibold">{t("accessibility.textSize")}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-outline btn-sm"
                aria-label={t("accessibility.smallerText")}
                disabled={preferences.size === "normal"}
                onClick={() => changeSize(-1)}
              >
                A−
              </button>
              <span className="min-w-12 text-center text-[12px] tabular-nums" aria-live="polite">
                {preferences.size === "normal" ? "100%" : preferences.size === "large" ? "115%" : "130%"}
              </span>
              <button
                type="button"
                className="btn-outline btn-sm"
                aria-label={t("accessibility.largerText")}
                disabled={preferences.size === "larger"}
                onClick={() => changeSize(1)}
              >
                A+
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2 border-t border-hairline pt-3">
            <button
              type="button"
              className="flex items-center justify-between gap-3 text-left text-[13px]"
              aria-pressed={preferences.spacing === "wide"}
              onClick={() => update({ spacing: preferences.spacing === "wide" ? "normal" : "wide" })}
            >
              <span>{t("accessibility.wideSpacing")}</span>
              <span aria-hidden="true">{preferences.spacing === "wide" ? "✓" : "○"}</span>
            </button>
            <button
              type="button"
              className="flex items-center justify-between gap-3 text-left text-[13px]"
              aria-pressed={preferences.highContrast}
              onClick={() => update({ highContrast: !preferences.highContrast })}
            >
              <span>{t("accessibility.highContrast")}</span>
              <span aria-hidden="true">{preferences.highContrast ? "✓" : "○"}</span>
            </button>
            <button
              type="button"
              className="flex items-center justify-between gap-3 text-left text-[13px]"
              aria-pressed={preferences.simplified}
              onClick={() => update({ simplified: !preferences.simplified })}
            >
              <span>{t("accessibility.simpleReading")}</span>
              <span aria-hidden="true">{preferences.simplified ? "✓" : "○"}</span>
            </button>
            <button
              type="button"
              className="flex items-center justify-between gap-3 text-left text-[13px]"
              aria-pressed={preferences.dyslexiaFont}
              onClick={() => update({ dyslexiaFont: !preferences.dyslexiaFont })}
            >
              <span>{t("accessibility.dyslexiaFont")}</span>
              <span aria-hidden="true">{preferences.dyslexiaFont ? "✓" : "○"}</span>
            </button>
          </div>

          <button
            type="button"
            className="btn-ghost btn-sm mt-3 w-full"
            onClick={() => update(DEFAULT_READING_PREFERENCES)}
          >
            {t("accessibility.restore")}
          </button>
        </section>
      ) : null}
    </div>
  );
}