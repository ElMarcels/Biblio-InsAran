import { z } from "zod";

import type { TranslationKey } from "./i18n/messages";
import type { TranslateParams } from "./i18n/translate";
import { CATEGORIES, LANGUAGES } from "./catalog";
import { isValidCardNumber } from "./reader-card";

/**
 * Marca un literal como clave de traducción. Los mensajes de Zod viajan como
 * claves hasta el formulario, que es quien los traduce.
 */
function msg(key: TranslationKey): string {
  return key;
}

/** Coincidencia sospechosa con un libro que ya está en el catálogo. */
export type DuplicateMatch = {
  id: string;
  title: string;
  author: string;
  /** Por qué se ha considerado duplicado. */
  reason: "isbn" | "title";
};

/** Clave y datos del aviso de duplicado que se muestra antes de guardar. */
export function duplicateMessage(duplicate: DuplicateMatch): {
  key: TranslationKey;
  params: TranslateParams;
} {
  const params = { title: duplicate.title, author: duplicate.author };
  if (duplicate.reason === "isbn") {
    return { key: "actions.duplicateIsbn", params };
  }
  return { key: "actions.duplicateTitle", params };
}

/** Estado que devuelven las Server Actions a los formularios. */
export type ActionState = {
  status: "idle" | "error" | "success" | "warning";
  /** Clave del mensaje (se traduce en el formulario). */
  message?: TranslationKey;
  /** Valores para los marcadores `{nombre}` del mensaje. */
  messageParams?: TranslateParams;
  fieldErrors?: Record<string, TranslationKey>;
  duplicate?: DuplicateMatch | null;
  /**
   * Devolución registrada con retraso: permite ofrecer en el propio formulario
   * la sanción (suspensión) del lector, cuya duración decide el personal.
   */
  lateReturn?: {
    readerId: string;
    readerName: string;
    days: number;
  };
  /** El acceso ha superado el primer factor y pide el segundo. */
  twoFactorRequired?: boolean;
  /** Datos para configurar la aplicación de autenticación. */
  twoFactorSetup?: {
    secret: string;
    otpauthUrl: string;
    qrDataUrl: string;
  };
  /** Códigos de recuperación recién generados (se muestran una sola vez). */
  recoveryCodes?: string[];
};

export const initialActionState: ActionState = { status: "idle" };

/**
 * Convierte los errores de Zod en un mapa `campo -> primera clave`.
 * Se construye a mano a partir de `issues` para no depender de utilidades
 * concretas de la versión de Zod.
 */
export function fieldErrors(error: z.ZodError): Record<string, TranslationKey> {
  const result: Record<string, TranslationKey> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    if (!result[key]) result[key] = issue.message as TranslationKey;
  }
  return result;
}

function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, msg("validation.textTooLong"))
    .transform((value) => (value === "" ? undefined : value))
    .optional();
}

// ---------------------------------------------------------------------------
// Etiquetas (materias libres)
// ---------------------------------------------------------------------------

/** Máximo de etiquetas por libro. */
export const MAX_TAGS = 12;
/** Longitud máxima de cada etiqueta. */
export const MAX_TAG_LENGTH = 40;

/**
 * Normaliza una etiqueta: quita espacios sobrantes y pone la inicial en
 * mayúscula, para que "novela" y "Novela" sean la misma materia.
 */
export function normalizeTag(value: string): string {
  const clean = value.trim().replace(/\s+/g, " ");
  if (!clean) return "";
  return clean.charAt(0).toLocaleUpperCase("es") + clean.slice(1);
}

/** Convierte un texto con etiquetas separadas por comas en una lista limpia. */
export function parseTags(value: string): string[] {
  const seen = new Set<string>();
  for (const raw of value.split(/[,;\n]/)) {
    const tag = normalizeTag(raw.slice(0, MAX_TAG_LENGTH));
    if (tag) seen.add(tag);
    if (seen.size >= MAX_TAGS) break;
  }
  return Array.from(seen);
}

const tagsSchema = z
  .string()
  .max(1000, msg("validation.tooManyTags"))
  .optional()
  .transform((value) => parseTags(value ?? ""));

// ---------------------------------------------------------------------------
// Acceso
// ---------------------------------------------------------------------------

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, msg("validation.usernameRequired"))
    .max(64, msg("validation.usernameTooLong")),
  password: z.string().min(1, msg("validation.passwordRequired")).max(200),
});

// ---------------------------------------------------------------------------
// Acceso del lector/a («Mi biblioteca»)
// ---------------------------------------------------------------------------

/** Un PIN son de 4 a 6 dígitos, sin letras ni espacios. */
const pinSchema = z
  .string()
  .trim()
  .regex(/^\d{4,6}$/, msg("validation.pinInvalid"))
  .max(6);

/** Acceso con número de carné y PIN. */
export const readerLoginSchema = z.object({
  cardNumber: z
    .string()
    .trim()
    .min(1, msg("validation.readerCardRequired"))
    .max(32, msg("validation.textTooLong")),
  pin: pinSchema,
});

/**
 * Cambio del PIN. `currentPin` solo es obligatorio cuando la persona ya tenía
 * PIN propio: en el primer acceso basta con elegir el nuevo (la sesión acaba
 * de validar el PIN inicial).
 */
export const changeReaderPinSchema = z
  .object({
    currentPin: pinSchema.optional(),
    newPin: pinSchema,
    confirmPin: z.string().trim().max(6),
    /** «1» si es el cambio obligatorio del primer acceso. */
    forced: z.literal("1").optional(),
  })
  .refine((data) => data.newPin === data.confirmPin, {
    message: msg("validation.pinMismatch"),
    path: ["confirmPin"],
  })
  .refine((data) => data.forced === "1" || Boolean(data.currentPin), {
    message: msg("validation.currentPinRequired"),
    path: ["currentPin"],
  });

// ---------------------------------------------------------------------------
// Libros
// ---------------------------------------------------------------------------

/** Host del que servimos las portadas (ver `src/lib/covers.ts`). */
const COVER_HOST = "covers.openlibrary.org";

/** ¿Es una URL de portada de Open Library? */
export function isAllowedCoverUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === COVER_HOST;
  } catch {
    return false;
  }
}

const coverUrlSchema = z
  .string()
  .trim()
  .max(500, msg("validation.coverUrlTooLong"))
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => value === undefined || isAllowedCoverUrl(value), {
    message: msg("validation.coverUrlHost"),
  });

export const bookSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, msg("validation.bookTitleRequired"))
    .max(220, msg("validation.bookTitleTooLong")),
  author: z
    .string()
    .trim()
    .min(1, msg("validation.bookAuthorRequired"))
    .max(180, msg("validation.bookAuthorTooLong")),
  category: z.enum(CATEGORIES, { message: msg("validation.bookCategory") }),
  isbn: optionalText(32),
  publisher: optionalText(160),
  year: z
    .union([z.literal(""), z.coerce.number().int()])
    .optional()
    .transform((value) => (value === "" || value === undefined ? undefined : value))
    .refine((value) => value === undefined || (value >= 1000 && value <= 2200), {
      message: msg("validation.bookYear"),
    }),
  language: z.enum(LANGUAGES).default("Español"),
  pages: z
    .union([z.literal(""), z.coerce.number().int()])
    .optional()
    .transform((value) => (value === "" || value === undefined ? undefined : value))
    .refine((value) => value === undefined || (value >= 1 && value <= 100000), {
      message: msg("validation.bookPages"),
    }),
  copies: z.coerce
    .number({ message: msg("validation.bookCopiesRequired") })
    .int(msg("validation.bookCopiesInteger"))
    .min(1, msg("validation.bookCopiesMin"))
    .max(9999, msg("validation.bookCopiesMax")),
  location: optionalText(60),
  recordNumber: optionalText(40),
  cdu: optionalText(40),
  coverUrl: coverUrlSchema,
  description: optionalText(2000),
  tags: tagsSchema,
});

export type BookInput = z.infer<typeof bookSchema>;

// ---------------------------------------------------------------------------
// Usuarios (solo dueño)
// ---------------------------------------------------------------------------

export const usernameSchema = z
  .string()
  .trim()
  .min(3, msg("validation.usernameMin"))
  .max(32, msg("validation.usernameMax"))
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    msg("validation.usernamePattern"),
  );

export const createUserSchema = z.object({
  username: usernameSchema,
  displayName: z
    .string()
    .trim()
    .min(2, msg("validation.displayNameRequired"))
    .max(120, msg("validation.nameTooLong")),
  password: z
    .string()
    .min(8, msg("validation.passwordMin"))
    .max(200, msg("validation.passwordMax")),
  // Rol de la cuenta nueva. Si llega un valor inesperado se crea como editora,
  // de modo que nunca se pueda escalar privilegios manipulando el formulario.
  role: z.enum(["EDITOR", "ADMIN"]).catch("EDITOR"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, msg("validation.currentPasswordRequired")),
    newPassword: z
      .string()
      .min(8, msg("validation.newPasswordMin"))
      .max(200),
    confirmPassword: z.string().min(1, msg("validation.confirmPasswordRequired")),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: msg("validation.passwordsMismatch"),
    path: ["confirmPassword"],
  });

export const resetPasswordSchema = z.object({
  userId: z.string().min(1),
  newPassword: z
    .string()
    .min(8, msg("validation.passwordMin"))
    .max(200, msg("validation.passwordMax")),
});

// ---------------------------------------------------------------------------
// Verificación en dos pasos
// ---------------------------------------------------------------------------

/** Código TOTP o código de recuperación. La validación fina es del servidor. */
const twoFactorCode = z
  .string()
  .trim()
  .min(1, msg("validation.twoFactorCodeRequired"))
  .max(32, msg("validation.twoFactorCodeInvalid"));

export const twoFactorCodeSchema = z.object({
  code: twoFactorCode,
});

export const twoFactorPasswordSchema = z.object({
  currentPassword: z.string().min(1, msg("validation.currentPasswordRequired")),
  code: twoFactorCode,
});

export const twoFactorPinSchema = z.object({
  currentPin: pinSchema,
  code: twoFactorCode,
});

// ---------------------------------------------------------------------------
// Lectores (préstamos gestionados por el personal)
// ---------------------------------------------------------------------------

/**
 * Número de carné, opcional pero con la nomenclatura fija del centro
 * (`INSARAN-0001`). El botón «Generar» del formulario rellena este valor.
 */
const cardNumberSchema = z
  .string()
  .trim()
  .max(32, msg("validation.textTooLong"))
  .optional()
  .transform((value) => (value === "" || value === undefined ? undefined : value))
  .refine((value) => value === undefined || isValidCardNumber(value), {
    message: msg("validation.readerCardFormat"),
  });

export const readerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, msg("validation.readerNameRequired"))
    .max(120, msg("validation.nameTooLong")),
  cardNumber: cardNumberSchema,
  groupName: optionalText(60),
  email: z
    .union([
      z.literal(""),
      z.string().trim().email(msg("validation.emailInvalid")).max(160),
    ])
    .optional()
    .transform((value) => (value === "" || value === undefined ? undefined : value)),
  phone: optionalText(30),
  notes: optionalText(500),
});

export type ReaderInput = z.infer<typeof readerSchema>;

/** Unidades con las que el personal mide una suspensión. */
export const SUSPENSION_UNITS = [
  "minutos",
  "horas",
  "dias",
  "semanas",
  "meses",
] as const;

export type SuspensionUnit = (typeof SUSPENSION_UNITS)[number];

/**
 * Suspensión del préstamo (sanción por retrasos u otras causas). La duración
 * la decide el personal: una cantidad en la unidad elegida, o permanente (sin
 * caducidad). Levantar la suspensión vigente se hace con el campo `lift`.
 */
export const suspensionSchema = z
  .object({
    readerId: z.string().min(1, msg("validation.readerIdRequired")),
    /** Marca la suspensión como permanente (no caduca). */
    permanent: z.literal("1").optional(),
    /** Cantidad de la duración (vacía si la suspensión es permanente). */
    amount: z
      .string()
      .trim()
      .max(7)
      .optional()
      .transform((value) => (value ? value : undefined)),
    unit: z
      .enum(SUSPENSION_UNITS, { message: msg("validation.suspensionUnitInvalid") })
      .optional(),
    reason: optionalText(200),
  })
  .refine((data) => data.permanent === "1" || data.amount !== undefined, {
    message: msg("validation.suspensionAmountRequired"),
    path: ["amount"],
  })
  .refine((data) => data.permanent === "1" || data.unit !== undefined, {
    message: msg("validation.suspensionUnitRequired"),
    path: ["unit"],
  })
  .refine((data) => data.amount === undefined || /^\d+$/.test(data.amount), {
    message: msg("validation.suspensionAmountInvalid"),
    path: ["amount"],
  });

export type SuspensionInput = z.infer<typeof suspensionSchema>;

/** Convierte "2026-03-15" en una fecha al final de ese día (en UTC). */
export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(`${year}-${month}-${day}T23:59:59.999Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Fecha de hoy en formato `YYYY-MM-DD`, para los campos `type="date"`. */
export function todayInput(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Suma días a una fecha `YYYY-MM-DD` y devuelve otra `YYYY-MM-DD`. */
export function addDaysInput(value: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return value;
  const date = new Date(`${value.trim()}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Préstamos y reservas
// ---------------------------------------------------------------------------

export const loanSchema = z.object({
  bookId: z.string().min(1, msg("validation.loanBookRequired")),
  readerId: z.string().min(1, msg("validation.loanReaderRequired")),
  dueAt: z
    .string()
    .trim()
    .min(1, msg("validation.loanDueRequired"))
    .refine((value) => parseDateInput(value) !== null, {
      message: msg("validation.loanDueInvalid"),
    }),
  notes: optionalText(500),
});

export type LoanInput = z.infer<typeof loanSchema>;

export const reservationSchema = z.object({
  bookId: z.string().min(1, msg("validation.loanBookRequired")),
  readerId: z.string().min(1, msg("validation.loanReaderRequired")),
  notes: optionalText(500),
});

// ---------------------------------------------------------------------------
// Listas curadas (colecciones)
// ---------------------------------------------------------------------------

export const collectionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, msg("validation.collectionNameRequired"))
    .max(80, msg("validation.collectionNameTooLong")),
  description: optionalText(300),
  course: optionalText(80),
  academicYear: z
    .string()
    .trim()
    .max(9, msg("validation.collectionAcademicYearInvalid"))
    .transform((value) => (value === "" ? undefined : value))
    .optional()
    .refine(
      (value) => !value || /^\d{4}-\d{4}$/.test(value),
      msg("validation.collectionAcademicYearInvalid"),
    )
    .refine((value) => {
      if (!value) return true;
      const [start, end] = value.split("-").map(Number);
      return end === start + 1;
    }, msg("validation.collectionAcademicYearInvalid")),
}).superRefine((value, context) => {
  if (Boolean(value.course) !== Boolean(value.academicYear)) {
    context.addIssue({
      code: "custom",
      path: [value.course ? "academicYear" : "course"],
      message: msg("validation.collectionCourseYearRequired"),
    });
  }
});

export type CollectionInput = z.infer<typeof collectionSchema>;

// ---------------------------------------------------------------------------
// Recursos digitales
// ---------------------------------------------------------------------------

export const DIGITAL_RESOURCE_TYPES = ["AUDIOBOOK", "PDF", "EBOOK", "LINK"] as const;
export type DigitalResourceType = (typeof DIGITAL_RESOURCE_TYPES)[number];

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export const digitalResourceSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, msg("validation.digitalResourceTitleRequired"))
    .max(180, msg("validation.digitalResourceTitleTooLong")),
  author: optionalText(160),
  type: z
    .string()
    .refine(
      (value): value is DigitalResourceType =>
        DIGITAL_RESOURCE_TYPES.includes(value as DigitalResourceType),
      msg("validation.digitalResourceTypeInvalid"),
    ),
  url: z
    .string()
    .trim()
    .max(2000, msg("validation.textTooLong"))
    .refine(isHttpUrl, msg("validation.digitalResourceUrlInvalid")),
  description: optionalText(1200),
  language: optionalText(40),
});

export type DigitalResourceInput = z.infer<typeof digitalResourceSchema>;

// ---------------------------------------------------------------------------
// Solicitudes de compra
// ---------------------------------------------------------------------------

/**
 * Solicitud de compra de un título que no está en el catálogo. La pueden
 * enviar las personas lectoras, el profesorado (sin cuenta, con su nombre y
 * correo) o el propio personal.
 */
export const purchaseSuggestionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, msg("validation.purchaseTitleRequired"))
    .max(220, msg("validation.purchaseTitleTooLong")),
  author: z
    .string()
    .trim()
    .min(2, msg("validation.purchaseAuthorRequired"))
    .max(180, msg("validation.purchaseAuthorTooLong")),
  isbn: optionalText(32),
  reason: optionalText(600),
  /** Nombre de quien propone (solo en el formulario público). */
  proposerName: optionalText(120),
  /** Correo de quien propone (solo en el formulario público). */
  proposerEmail: z
    .union([
      z.literal(""),
      z.string().trim().email(msg("validation.emailInvalid")).max(160),
    ])
    .optional()
    .transform((value) => (value === "" || value === undefined ? value : value)),
});

export type PurchaseSuggestionInput = z.infer<typeof purchaseSuggestionSchema>;

// ---------------------------------------------------------------------------
// Listas de lectura de la persona lectora
// ---------------------------------------------------------------------------

/** Nombre de la lista que crea la persona lectora. */
export const readerListSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, msg("validation.readerListNameRequired"))
    .max(60, msg("validation.readerListNameTooLong")),
});

export type ReaderListInput = z.infer<typeof readerListSchema>;

export const readingJournalSchema = z.object({
  bookId: z.string().min(1, msg("validation.loanBookRequired")),
  status: z
    .string()
    .refine((value): value is "STARTED" | "FINISHED" =>
      value === "STARTED" || value === "FINISHED",
    msg("validation.readingStatusInvalid")),
  progress: z.coerce
    .number()
    .int(msg("validation.readingProgressInvalid"))
    .min(0, msg("validation.readingProgressInvalid"))
    .max(100, msg("validation.readingProgressInvalid")),
  notes: optionalText(2000),
});

export type ReadingJournalInput = z.infer<typeof readingJournalSchema>;

/** Listas que puede tener una persona lectora. */
export const MAX_READER_LISTS = 10;

/** Libros que puede tener en cada lista. */
export const MAX_READER_LIST_BOOKS = 100;

// ---------------------------------------------------------------------------
// Novedades de la plataforma (changelog)
// ---------------------------------------------------------------------------

export const changelogSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, msg("validation.changelogTitleRequired"))
    .max(120, msg("validation.changelogTitleTooLong")),
  body: z
    .string()
    .trim()
    .min(1, msg("validation.changelogBodyRequired"))
    .max(20000, msg("validation.changelogBodyTooLong")),
  tourSteps: z
    .string()
    .trim()
    .max(1120, msg("validation.changelogTourTooLong"))
    .optional()
    .transform((value) => {
      if (!value) return undefined;
      return value
        .split(/\r?\n/)
        .map((step) => step.trim())
        .filter(Boolean)
        .join("\n");
    })
    .refine((value) => !value || value.split("\n").length <= 5, msg("validation.changelogTourTooManySteps"))
    .refine((value) => !value || value.split("\n").every((step) => step.length <= 220), msg("validation.changelogTourStepTooLong")),
});

export type ChangelogInput = z.infer<typeof changelogSchema>;

export const ARAN_IDEA_STATUSES = [
  "NEW",
  "REVIEWING",
  "PLANNED",
  "REJECTED",
  "IMPLEMENTED",
] as const;
export type AranIdeaStatus = (typeof ARAN_IDEA_STATUSES)[number];

export const aranIdeaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, msg("validation.aranIdeaTitleRequired"))
    .max(140, msg("validation.aranIdeaTitleTooLong")),
  description: z
    .string()
    .trim()
    .min(10, msg("validation.aranIdeaDescriptionRequired"))
    .max(3000, msg("validation.aranIdeaDescriptionTooLong")),
});

export const reviewSchema = z.object({
  bookId: z.string().min(1, "actions.bookNoId"),
  rating: z.coerce
    .number()
    .int()
    .min(1, "review.ratingRequired")
    .max(5, "review.ratingInvalid"),
  comment: z.string().max(1000).optional().or(z.literal("")),
});

export type ReviewInput = z.infer<typeof reviewSchema>;

/**
 * Convierte un nombre en un identificador de URL: "Club de lectura" ->
 * "club-de-lectura". Sin acentos ni signos, para que el enlace sea legible.
 */
export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
