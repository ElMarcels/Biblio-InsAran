export type ReadingSize = "normal" | "large" | "larger";
export type ReadingSpacing = "normal" | "wide";

export type ReadingPreferences = {
  size: ReadingSize;
  spacing: ReadingSpacing;
  highContrast: boolean;
  simplified: boolean;
  dyslexiaFont: boolean;
};

export const READING_PREFERENCES_KEY = "aranos_reading_preferences";

export const DEFAULT_READING_PREFERENCES: ReadingPreferences = {
  size: "normal",
  spacing: "normal",
  highContrast: false,
  simplified: false,
  dyslexiaFont: false,
};

export function normalizeReadingPreferences(value: unknown): ReadingPreferences {
  if (!value || typeof value !== "object") return DEFAULT_READING_PREFERENCES;
  const data = value as Record<string, unknown>;
  return {
    size: data.size === "large" || data.size === "larger" ? data.size : "normal",
    spacing: data.spacing === "wide" ? "wide" : "normal",
    highContrast: data.highContrast === true,
    simplified: data.simplified === true,
    dyslexiaFont: data.dyslexiaFont === true,
  };
}

export function applyReadingPreferences(preferences: ReadingPreferences) {
  const root = document.documentElement;
  root.dataset.readingSize = preferences.size;
  root.dataset.readingSpacing = preferences.spacing;
  root.dataset.readingContrast = String(preferences.highContrast);
  root.dataset.readingMode = preferences.simplified ? "simple" : "standard";
  root.dataset.dyslexiaFont = String(preferences.dyslexiaFont);
}

/** Aplica las preferencias locales antes del primer pintado para evitar destellos. */
export const READING_PREFERENCES_INIT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem("${READING_PREFERENCES_KEY}")||"{}");var s=p.size==="large"||p.size==="larger"?p.size:"normal";var r=document.documentElement;r.dataset.readingSize=s;r.dataset.readingSpacing=p.spacing==="wide"?"wide":"normal";r.dataset.readingContrast=String(p.highContrast===true);r.dataset.readingMode=p.simplified===true?"simple":"standard";r.dataset.dyslexiaFont=String(p.dyslexiaFont===true);}catch(e){}})();`;