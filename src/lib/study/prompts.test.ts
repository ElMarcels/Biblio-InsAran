import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { studyInstruction, studySystemInstruction } from "./prompts";

const notebook = {
  summaryStyle: "outline",
  summaryLength: "medium",
  quizDifficulty: "medium",
  quizCount: 5,
  flashcardCount: 8,
  guideQuestionCount: 4,
};

describe("instrucciones de Repasa Libros", () => {
  it("indica que la aplicación genera el PDF y prohíbe pedir pdflatex", () => {
    const instruction = studySystemInstruction("es");

    assert.match(instruction, /genera el PDF automáticamente/);
    assert.match(instruction, /No generes código LaTeX ni archivos \.tex/);
    assert.match(instruction, /pdflatex resumen\.tex/);
  });

  it("pide resúmenes en Markdown sin instrucciones de compilación", () => {
    const instruction = studyInstruction("summary", notebook, "ca");

    assert.match(instruction, /català/);
    assert.match(instruction, /idees clau|idees principals/);
    assert.match(instruction, /Markdown senzill/);
    assert.match(instruction, /PDF llegible/);
    assert.match(instruction, /no incloguis instruccions de compilació/i);
  });
});