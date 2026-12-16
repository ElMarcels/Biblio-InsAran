import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";

import { createStudyPdf, parseStudyMarkdown } from "./pdf";

describe("PDF de Repasa Libros", () => {
  it("conserva la jerarquía Markdown y distingue listas y citas", () => {
    const blocks = parseStudyMarkdown(
      "# Idea central\n\nUna explicación **importante**.\n\n- Primera idea\n- Segunda idea\n\n> Una cita del material",
    );

    assert.deepEqual(blocks.map((block) => block.type), ["heading", "paragraph", "list", "list", "quote"]);
    assert.equal(blocks[0].type === "heading" ? blocks[0].level : null, 1);
    assert.equal(blocks[1].type === "paragraph" ? blocks[1].text : null, "Una explicación importante.");
  });

  it("genera un PDF con metadatos y pies de página al paginar contenido largo", async () => {
    const content = Array.from({ length: 95 }, (_, index) =>
      `## Idea principal ${index + 1}\n\nEsta explicación desarrolla un concepto importante para comprender el libro y recordar sus relaciones.`,
    ).join("\n\n");
    const bytes = await createStudyPdf({
      title: "Resumen de prueba",
      type: "summary",
      content,
      notebookTitle: "Cuaderno de lectura",
      bookTitle: "La plaça del Diamant",
      author: "Mercè Rodoreda",
      createdAt: new Date("2026-12-16T09:30:00.000Z"),
      locale: "ca",
    });
    const pdf = await PDFDocument.load(bytes);

    assert.equal(pdf.getTitle(), "Resumen de prueba");
    assert.ok(pdf.getPageCount() > 1);
  });
});