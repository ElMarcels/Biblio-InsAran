export type ReadingProfileBook = {
  id: string;
  title: string;
  category: string;
  language: string;
  tags: string[];
};

export type RecommendationCandidate = ReadingProfileBook & {
  available: number;
};

export type RecommendationReason = {
  type: "category" | "language" | "tag";
  value: string;
};

export type HistoryRecommendation<T extends RecommendationCandidate> = {
  book: T;
  reasons: RecommendationReason[];
};

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase("es");
}

function increment(counts: Map<string, number>, value: string) {
  const key = normalize(value);
  if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
}

/** Ordena libros por los rasgos comunes con las lecturas previas del lector. */
export function rankFromReadingHistory<T extends RecommendationCandidate>(
  candidates: T[],
  history: ReadingProfileBook[],
  limit = 8,
): HistoryRecommendation<T>[] {
  const historyIds = new Set(history.map((book) => book.id));
  const categories = new Map<string, number>();
  const languages = new Map<string, number>();
  const tags = new Map<string, number>();

  for (const book of history) {
    increment(categories, book.category);
    increment(languages, book.language);
    for (const tag of new Set(book.tags.map(normalize))) increment(tags, tag);
  }

  return candidates
    .filter((book) => book.available > 0 && !historyIds.has(book.id))
    .map((book) => {
      const reasons: RecommendationReason[] = [];
      const categoryCount = categories.get(normalize(book.category)) ?? 0;
      const languageCount = languages.get(normalize(book.language)) ?? 0;
      const matchingTags = book.tags
        .filter((tag) => tags.has(normalize(tag)))
        .sort((a, b) => (tags.get(normalize(b)) ?? 0) - (tags.get(normalize(a)) ?? 0));

      if (categoryCount > 0) {
        reasons.push({ type: "category", value: book.category });
      }
      if (languageCount > 0) {
        reasons.push({ type: "language", value: book.language });
      }
      for (const tag of matchingTags.slice(0, 2)) {
        reasons.push({ type: "tag", value: tag });
      }

      const score =
        Math.min(categoryCount, 3) * 4 +
        Math.min(languageCount, 3) * 2 +
        matchingTags.reduce(
          (sum, tag) => sum + Math.min(tags.get(normalize(tag)) ?? 0, 3) * 3,
          0,
        );

      return { book, reasons, score };
    })
    .filter((item) => item.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.reasons.length - a.reasons.length ||
        a.book.title.localeCompare(b.book.title, "es"),
    )
    .slice(0, Math.max(0, limit))
    .map(({ book, reasons }) => ({ book, reasons }));
}

export type PopularityRating = {
  average: number;
  count: number;
};

export function rankByRatings<T extends RecommendationCandidate & { available: number }>(
  candidates: T[],
  ratings: Map<string, PopularityRating>,
  limit = 8,
): Array<{ book: T; average: number; count: number }> {
  return candidates
    .filter((book) => book.available > 0 && ratings.has(book.id))
    .map((book) => {
      const rating = ratings.get(book.id)!;
      return {
        book,
        ...rating,
        score: rating.average * Math.log2(rating.count + 1),
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.average - a.average ||
        a.book.title.localeCompare(b.book.title, "es"),
    )
    .slice(0, Math.max(0, limit))
    .map(({ book, average, count }) => ({ book, average, count }));
}