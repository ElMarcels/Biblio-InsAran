import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { readStudyResponse } from "./api-response";

describe("lectura de respuestas de Repasa Libros", () => {
  it("interpreta las respuestas JSON válidas", async () => {
    const response = new Response(JSON.stringify({ notebooks: [] }));

    assert.deepEqual(await readStudyResponse(response, "Error genérico"), { notebooks: [] });
  });

  it("usa un mensaje comprensible cuando el servidor devuelve una respuesta vacía", async () => {
    const response = new Response(null, { status: 500 });

    await assert.rejects(readStudyResponse(response, "No se ha podido completar la operación."), {
      message: "No se ha podido completar la operación.",
    });
  });

  it("usa un mensaje comprensible cuando el servidor devuelve contenido que no es JSON", async () => {
    const response = new Response("Internal Server Error", { status: 500 });

    await assert.rejects(readStudyResponse(response, "No se ha podido completar la operación."), {
      message: "No se ha podido completar la operación.",
    });
  });
});