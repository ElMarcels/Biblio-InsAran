import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  changelogSchema,
  collectionSchema,
  readingJournalSchema,
} from "./validation";

const changelog = { title: "Novedad", body: "Cambios de la plataforma." };

describe("changelogSchema tour steps", () => {
  it("normalizes whitespace and ignores empty lines", () => {
    const result = changelogSchema.safeParse({
      ...changelog,
      tourSteps: "  Abre el panel  \n\n  Selecciona la función  ",
    });

    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.tourSteps, "Abre el panel\nSelecciona la función");
    }
  });

  it("allows an empty tour and accepts the five-step, 220-character limits", () => {
    const empty = changelogSchema.safeParse({ ...changelog, tourSteps: "  \n  " });
    const maximum = changelogSchema.safeParse({
      ...changelog,
      tourSteps: Array.from({ length: 5 }, () => "a".repeat(220)).join("\n"),
    });

    assert.equal(empty.success, true);
    if (empty.success) assert.equal(empty.data.tourSteps, undefined);
    assert.equal(maximum.success, true);
  });

  it("rejects more than five steps", () => {
    const result = changelogSchema.safeParse({
      ...changelog,
      tourSteps: Array.from({ length: 6 }, (_, index) => `Paso ${index + 1}`).join("\n"),
    });

    assert.equal(result.success, false);
  });

  it("rejects a step longer than 220 characters", () => {
    const result = changelogSchema.safeParse({
      ...changelog,
      tourSteps: "a".repeat(221),
    });

    assert.equal(result.success, false);
  });
});

describe("collectionSchema school reading metadata", () => {
  const collection = { name: "Lecturas obligatorias", description: "" };

  it("accepts a course and its consecutive academic year", () => {
    const result = collectionSchema.safeParse({
      ...collection,
      course: "1.º ESO",
      academicYear: "2025-2026",
    });

    assert.equal(result.success, true);
  });

  it("rejects incomplete or non-consecutive school-year metadata", () => {
    assert.equal(
      collectionSchema.safeParse({ ...collection, course: "1.º ESO" }).success,
      false,
    );
    assert.equal(
      collectionSchema.safeParse({
        ...collection,
        course: "1.º ESO",
        academicYear: "2025-2027",
      }).success,
      false,
    );
  });
});

describe("readingJournalSchema", () => {
  const entry = { bookId: "book-1", status: "STARTED", progress: "35", notes: "" };

  it("accepts valid progress and both reading states", () => {
    assert.equal(readingJournalSchema.safeParse(entry).success, true);
    assert.equal(
      readingJournalSchema.safeParse({ ...entry, status: "FINISHED", progress: "100" })
        .success,
      true,
    );
  });

  it("rejects invalid states and progress outside the percentage range", () => {
    assert.equal(readingJournalSchema.safeParse({ ...entry, status: "PAUSED" }).success, false);
    assert.equal(readingJournalSchema.safeParse({ ...entry, progress: "101" }).success, false);
  });
});