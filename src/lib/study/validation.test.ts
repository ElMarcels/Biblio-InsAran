import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createStudyNotebookSchema,
  createStudySourceSchema,
  studyRequestSchema,
  updateStudyNotebookSchema,
  updateStudySourceSchema,
} from "./validation";

describe("validación de cuadernos de estudio", () => {
  it("normaliza el título y exige un libro de catálogo", () => {
    assert.deepEqual(
      createStudyNotebookSchema.parse({ title: "  La isla  ", bookId: "book-1" }),
      { title: "La isla", bookId: "book-1" },
    );
    assert.equal(createStudyNotebookSchema.safeParse({ title: "Cuaderno" }).success, false);
  });

  it("limita memoria y parámetros de generación a valores permitidos", () => {
    assert.equal(updateStudyNotebookSchema.safeParse({ memory: "Apuntes" }).success, true);
    assert.equal(updateStudyNotebookSchema.safeParse({ memory: "x".repeat(12001) }).success, false);
    assert.equal(updateStudyNotebookSchema.safeParse({ quizCount: 21 }).success, false);
    assert.equal(updateStudyNotebookSchema.safeParse({ flashcardCount: 31 }).success, false);
    assert.equal(updateStudyNotebookSchema.safeParse({ guideQuestionCount: 2 }).success, false);
    assert.equal(updateStudyNotebookSchema.safeParse({ summaryStyle: "any" }).success, false);
  });

  it("rechaza acciones desconocidas y normaliza los mensajes", () => {
    assert.deepEqual(
      studyRequestSchema.parse({ notebookId: "book-1", type: "chat", prompt: "  Ayúdame  " }),
      { notebookId: "book-1", type: "chat", prompt: "Ayúdame", locale: "es" },
    );
    assert.equal(
      studyRequestSchema.safeParse({ notebookId: "book-1", type: "delete-everything" }).success,
      false,
    );
  });

  it("valida y normaliza fuentes de texto y permite cambiar su inclusión", () => {
    assert.deepEqual(
      createStudySourceSchema.parse({ title: "  Apuntes  ", content: "  Una fuente útil.  " }),
      { title: "Apuntes", content: "Una fuente útil." },
    );
    assert.equal(createStudySourceSchema.safeParse({ title: "", content: "texto" }).success, false);
    assert.equal(createStudySourceSchema.safeParse({ title: "Notas", content: "x".repeat(12001) }).success, false);
    assert.equal(updateStudySourceSchema.safeParse({ enabled: false }).success, true);
    assert.equal(updateStudySourceSchema.safeParse({ enabled: "false" }).success, false);
  });
});