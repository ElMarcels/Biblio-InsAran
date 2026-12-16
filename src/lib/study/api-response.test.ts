import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fetchStudyWithRetry, readStudyResponse, studyErrorMessage } from "./api-response";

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

describe("peticiones de lectura de Repasa Libros", () => {
  it("reintenta una vez un fallo de red en una petición GET", async () => {
    let attempts = 0;
    const fetcher: typeof fetch = async () => {
      attempts += 1;
      if (attempts === 1) throw new TypeError("Failed to fetch");
      return new Response("{}", { status: 200 });
    };

    const response = await fetchStudyWithRetry("/api/repasa-libros/cuadernos", {}, fetcher, 0);

    assert.equal(response.status, 200);
    assert.equal(attempts, 2);
  });

  it("no reintenta una respuesta HTTP de error", async () => {
    let attempts = 0;
    const fetcher: typeof fetch = async () => {
      attempts += 1;
      return new Response("{}", { status: 503 });
    };

    const response = await fetchStudyWithRetry("/api/repasa-libros/cuadernos", {}, fetcher, 0);

    assert.equal(response.status, 503);
    assert.equal(attempts, 1);
  });

  it("no reintenta peticiones que pueden modificar datos", async () => {
    let attempts = 0;
    const fetcher: typeof fetch = async () => {
      attempts += 1;
      throw new TypeError("Failed to fetch");
    };

    await assert.rejects(
      fetchStudyWithRetry("/api/repasa-libros/cuadernos", { method: "POST" }, fetcher, 0),
      { message: "Failed to fetch" },
    );
    assert.equal(attempts, 1);
  });

  it("traduce errores de transporte sin ocultar mensajes del servidor", () => {
    assert.equal(
      studyErrorMessage(new TypeError("Failed to fetch"), "Error genérico", "Comprueba la conexión."),
      "Comprueba la conexión.",
    );
    assert.equal(
      studyErrorMessage(new Error("No se encuentra el cuaderno."), "Error genérico", "Comprueba la conexión."),
      "No se encuentra el cuaderno.",
    );
  });
});