import assert from "node:assert/strict";
import test from "node:test";

import { rankByRatings, rankFromReadingHistory } from "./recommendations";

const candidate = (
  id: string,
  title: string,
  category: string,
  language: string,
  tags: string[],
  available = 1,
) => ({ id, title, category, language, tags, available });

test("rankFromReadingHistory excludes read and unavailable books, then explains matches", () => {
  const history = [candidate("read", "Llegit", "Novel·la", "Català", ["Misteri"])];
  const result = rankFromReadingHistory(
    [
      candidate("same", "Un altre", "Novel·la", "Català", ["misteri"]),
      candidate("unavailable", "Sense", "Novel·la", "Català", ["Misteri"], 0),
      candidate("read", "Llegit", "Novel·la", "Català", ["Misteri"]),
      candidate("different", "Un altre gènere", "Poesia", "Español", []),
    ],
    history,
  );

  assert.equal(result.length, 1);
  assert.equal(result[0]?.book.id, "same");
  assert.deepEqual(result[0]?.reasons, [
    { type: "category", value: "Novel·la" },
    { type: "language", value: "Català" },
    { type: "tag", value: "misteri" },
  ]);
});

test("rankFromReadingHistory gives stronger matches priority and respects the limit", () => {
  const history = [
    candidate("h1", "Primer", "Novel·la", "Català", ["Misteri"]),
    candidate("h2", "Segon", "Novel·la", "Català", ["Misteri"]),
  ];
  const result = rankFromReadingHistory(
    [
      candidate("weak", "A feble", "Novel·la", "Francès", []),
      candidate("strong", "B fort", "Novel·la", "Català", ["Misteri"]),
    ],
    history,
    1,
  );

  assert.equal(result.length, 1);
  assert.equal(result[0]?.book.id, "strong");
});

test("rankByRatings ranks available books using mean score and number of reviews", () => {
  const books = [
    candidate("few", "Poca mostra", "Novel·la", "Català", [], 1),
    candidate("many", "Molta mostra", "Novel·la", "Català", [], 1),
    candidate("out", "Sense còpies", "Novel·la", "Català", [], 0),
  ];
  const result = rankByRatings(
    books,
    new Map([
      ["few", { average: 5, count: 1 }],
      ["many", { average: 4.5, count: 8 }],
      ["out", { average: 5, count: 20 }],
    ]),
  );

  assert.deepEqual(result.map((item) => item.book.id), ["many", "few"]);
});