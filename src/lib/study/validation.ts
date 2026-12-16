import { z } from "zod";

export const studySettingsSchema = z.object({
  summaryStyle: z.enum(["outline", "plain", "key-points"]),
  summaryLength: z.enum(["short", "medium", "detailed"]),
  quizDifficulty: z.enum(["easy", "medium", "hard"]),
  quizCount: z.number().int().min(3).max(20),
  flashcardCount: z.number().int().min(3).max(30),
  guideQuestionCount: z.number().int().min(3).max(20),
});

export const createStudyNotebookSchema = z.object({
  title: z.string().trim().min(1).max(100),
  bookId: z.string().trim().min(1).max(100),
});

export const createStudySourceSchema = z.object({
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(12000),
});

export const updateStudySourceSchema = z.object({
  enabled: z.boolean(),
});

export const updateStudyNotebookSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    memory: z.string().max(12000).optional(),
    ...studySettingsSchema.shape,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0);

export const studyRequestSchema = z.object({
  notebookId: z.string().trim().min(1).max(100),
  type: z.enum(["chat", "summary", "quiz", "flashcards", "guide"]),
  prompt: z.string().trim().max(2000).optional(),
  locale: z.enum(["es", "ca"]).default("es"),
});

export type StudySettings = z.infer<typeof studySettingsSchema>;
export type StudyRequest = z.infer<typeof studyRequestSchema>;