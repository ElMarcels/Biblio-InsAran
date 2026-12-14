import Link from "next/link";

import { BookCard } from "@/components/BookCard";
import { EmptyState } from "@/components/EmptyState";
import { PageTransition } from "@/components/PageTransition";
import { getCurrentReader } from "@/lib/reader-auth";
import { activeReservationCounts, onLoanCounts } from "@/lib/library";
import { getLocale, getT } from "@/lib/i18n/server";
import type { TranslationKey } from "@/lib/i18n/translate";
import { prisma } from "@/lib/prisma";
import {
  rankByRatings,
  rankFromReadingHistory,
} from "@/lib/recommendations";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("recommendations.title") };
}

export default async function RecommendationsPage() {
  const [t, locale, reader] = await Promise.all([
    getT(),
    getLocale(),
    getCurrentReader(),
  ]);
  const historyRows =
    reader && !reader.pinMustChange
      ? await prisma.readingJournal.findMany({
          where: { readerId: reader.id },
          select: {
            book: {
              select: { id: true, title: true, category: true, language: true, tags: true },
            },
          },
        })
      : [];
  const history = historyRows.map((row) => row.book);
  const books = await prisma.book.findMany({
    where: { copies: { gt: 0 } },
    orderBy: [{ title: "asc" }],
    select: {
      id: true,
      title: true,
      author: true,
      category: true,
      language: true,
      tags: true,
      year: true,
      copies: true,
      coverUrl: true,
      createdAt: true,
    },
  });
  const bookIds = books.map((book) => book.id);
  const [onLoan, reserved, reviewRows] = await Promise.all([
    onLoanCounts(bookIds),
    activeReservationCounts(bookIds),
    bookIds.length > 0
      ? prisma.review.groupBy({
          by: ["bookId"],
          where: { bookId: { in: bookIds }, approved: true },
          _avg: { rating: true },
          _count: { _all: true },
        })
      : Promise.resolve([]),
  ]);

  const candidates = books.map((book) => ({
    ...book,
    available: Math.max(
      0,
      book.copies - (onLoan.get(book.id) ?? 0) - (reserved.get(book.id) ?? 0),
    ),
  }));
  const personalized =
    history.length > 0
      ? rankFromReadingHistory(candidates, history)
      : [];
  const ratings = new Map(
    reviewRows.flatMap((row) =>
      row._avg.rating === null
        ? []
        : [[row.bookId, { average: row._avg.rating, count: row._count._all }] as const],
    ),
  );
  const readIds = new Set(history.map((book) => book.id));
  const popular = rankByRatings(
    candidates.filter((book) => !readIds.has(book.id)),
    ratings,
  );
  const recommendations = personalized.length > 0 ? personalized : popular;
  const isPersonalized = personalized.length > 0;
  const newest =
    recommendations.length === 0
      ? candidates
          .filter((book) => book.available > 0 && !readIds.has(book.id))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, 8)
      : [];

  const reasonLabel = (reason: { type: string; value: string }): TranslationKey => {
    if (reason.type === "category") return "recommendations.reason.category";
    if (reason.type === "language") return "recommendations.reason.language";
    return "recommendations.reason.tag";
  };

  const ratingText = (rating: number) =>
    new Intl.NumberFormat(locale === "ca" ? "ca-ES" : "es-ES", {
      maximumFractionDigits: 1,
    }).format(rating);

  return (
    <PageTransition>
      <div className="shell flex flex-1 flex-col py-10">
        <header className="mb-8 max-w-3xl">
          <p className="micro mb-3">{t("recommendations.eyebrow")}</p>
          <h1 className="font-display text-[28px] sm:text-[38px] lg:text-[46px]">
            {t("recommendations.title")}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            {t(
              isPersonalized
                ? "recommendations.introPersonalized"
                : popular.length > 0
                  ? "recommendations.introPopular"
                  : "recommendations.introRecent",
            )}
          </p>
          {!reader || reader.pinMustChange ? (
            <p className="mt-2 text-[13px] text-ink-faint">
              {t("recommendations.signInHint")} {" "}
              <Link href="/mi-biblioteca" className="font-semibold underline underline-offset-2">
                {t("nav.miBiblioteca")}
              </Link>
            </p>
          ) : null}
        </header>

        {recommendations.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {recommendations.map((item) => (
              <li key={item.book.id} className="flex flex-col gap-2">
                <BookCard book={item.book} />
                <ul className="flex flex-col gap-1 px-1" aria-label={t("recommendations.whyThisBook")}>
                  {isPersonalized && "reasons" in item
                    ? item.reasons.map((reason, index) => (
                        <li key={`${reason.type}-${reason.value}-${index}`} className="text-[12px] leading-snug text-ink-soft">
                          {t(reasonLabel(reason), { value: reason.value })}
                        </li>
                      ))
                    : "average" in item
                      ? [
                          <li key="rating" className="text-[12px] leading-snug text-ink-soft">
                            {t("recommendations.reason.rating", {
                              rating: ratingText(item.average),
                              count: item.count,
                            })}
                          </li>,
                        ]
                      : null}
                </ul>
              </li>
            ))}
          </ul>
        ) : newest.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {newest.map((book) => (
              <li key={book.id} className="flex flex-col gap-2">
                <BookCard book={book} />
                <p className="px-1 text-[12px] text-ink-soft">
                  {t("recommendations.reason.new")}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={t("recommendations.emptyTitle")}
            description={t("recommendations.emptyDescription")}
          />
        )}
      </div>
    </PageTransition>
  );
}