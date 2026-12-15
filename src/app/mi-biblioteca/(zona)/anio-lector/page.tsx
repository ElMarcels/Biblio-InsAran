import Link from "next/link";

import { PageTransition } from "@/components/PageTransition";
import { ReadingGoalForm } from "@/components/reader/ReadingGoalForm";
import { LOCALE_TAGS } from "@/lib/i18n/config";
import { getLocale, getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";
import { requireReader } from "@/lib/reader-auth";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("reader.annualTitle") };
}

export default async function ReadingYearPage() {
  const [reader, locale, t] = await Promise.all([
    requireReader(),
    getLocale(),
    getT(),
  ]);
  const year = new Date().getFullYear();
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year + 1, 0, 1));
  const [finished, inProgress, goal] = await Promise.all([
    prisma.readingJournal.findMany({
      where: {
        readerId: reader.id,
        status: "FINISHED",
        finishedAt: { gte: start, lt: end },
      },
      select: {
        finishedAt: true,
        book: {
          select: { id: true, title: true, author: true, category: true },
        },
      },
      orderBy: { finishedAt: "desc" },
    }),
    prisma.readingJournal.findMany({
      where: { readerId: reader.id, status: "STARTED" },
      select: { progress: true },
    }),
    prisma.readingGoal.findUnique({
      where: { readerId_year: { readerId: reader.id, year } },
      select: { targetBooks: true },
    }),
  ]);

  const monthlyFinishes = Array.from({ length: 12 }, () => 0);
  const categoryCounts = new Map<string, number>();
  for (const entry of finished) {
    if (entry.finishedAt) {
      const month = entry.finishedAt.getUTCMonth();
      monthlyFinishes[month] = (monthlyFinishes[month] ?? 0) + 1;
    }
    categoryCounts.set(
      entry.book.category,
      (categoryCounts.get(entry.book.category) ?? 0) + 1,
    );
  }

  const categories = Array.from(categoryCounts.entries()).sort((a, b) => b[1] - a[1]);
  const averageProgress = inProgress.length
    ? Math.round(
        inProgress.reduce((sum, entry) => sum + entry.progress, 0) /
          inProgress.length,
      )
    : 0;
  const goalPercent = goal
    ? Math.round((finished.length / goal.targetBooks) * 100)
    : null;
  const monthFormatter = new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    month: "long",
    timeZone: "UTC",
  });
  const maxMonthlyFinishes = Math.max(...monthlyFinishes, 1);

  return (
    <PageTransition>
      <div className="flex flex-col gap-7">
        <header>
          <p className="micro mb-1">{year}</p>
          <h2 className="font-display text-[26px] font-bold">
            {t("reader.annualTitle")}
          </h2>
          <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">
            {t("reader.annualLead")}
          </p>
          <p className="mt-2 text-[13px] text-ink-faint">
            {t("reader.annualPrivacy")}
          </p>
        </header>

        <section className="grid gap-3 sm:grid-cols-3" aria-label={t("reader.annualTitle")}>
          <div className="border-2 border-line bg-surface p-4">
            <p className="micro">{t("reader.annualFinishedCount")}</p>
            <p className="mt-2 font-display text-[30px] font-bold">{finished.length}</p>
          </div>
          <div className="border-2 border-line bg-surface p-4">
            <p className="micro">{t("reader.annualReadingNow")}</p>
            <p className="mt-2 font-display text-[30px] font-bold">{inProgress.length}</p>
          </div>
          <div className="border-2 border-line bg-surface p-4">
            <p className="micro">{t("reader.annualAverageProgress")}</p>
            <p className="mt-2 font-display text-[30px] font-bold">{averageProgress}%</p>
          </div>
        </section>

        <section className="border-2 border-line bg-surface p-5">
          <div className="mb-4">
            <h3 className="font-display text-[20px] font-bold">
              {t("reader.annualGoal")}
            </h3>
            <p className="mt-1 text-[13px] text-ink-soft">
              {t("reader.annualGoalLead")}
            </p>
            <p className="mt-1 text-[13px] text-ink-soft">
              {goal
                ? t("reader.annualGoalProgress", {
                    finished: finished.length,
                    target: goal.targetBooks,
                  })
                : t("reader.annualNoGoal")}
            </p>
          </div>
          {goal && goalPercent !== null ? (
            <div className="mb-5">
              <div
                className="h-3 overflow-hidden border border-line bg-paper"
                role="progressbar"
                aria-valuenow={Math.min(100, goalPercent)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t("reader.annualGoalProgress", {
                  finished: finished.length,
                  target: goal.targetBooks,
                })}
              >
                <div
                  className="h-full bg-accent"
                  style={{ width: `${Math.min(100, goalPercent)}%` }}
                />
              </div>
              <p className="mt-2 text-[13px] font-semibold">
                {finished.length >= goal.targetBooks
                  ? t("reader.annualGoalReached")
                  : t("reader.annualGoalRemaining", {
                      count: goal.targetBooks - finished.length,
                    })}
              </p>
            </div>
          ) : null}
          <ReadingGoalForm targetBooks={goal?.targetBooks} />
        </section>

        <section className="border-2 border-line bg-surface p-5">
          <h3 className="font-display text-[20px] font-bold">
            {t("reader.annualMonthly")}
          </h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {monthlyFinishes.map((count, month) => (
              <li key={month} className="flex items-center gap-3 text-[13px]">
                <span className="w-24 capitalize text-ink-soft">
                  {monthFormatter.format(new Date(Date.UTC(year, month, 1)))}
                </span>
                <div className="h-2 flex-1 bg-paper" aria-hidden="true">
                  <div
                    className="h-full bg-accent"
                    style={{ width: `${(count / maxMonthlyFinishes) * 100}%` }}
                  />
                </div>
                <span className="w-16 text-right text-ink-faint">
                  {t("reader.annualMonthCount", { count })}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          <div className="border-2 border-line bg-surface p-5">
            <h3 className="font-display text-[20px] font-bold">
              {t("reader.annualCategories")}
            </h3>
            {categories.length ? (
              <ul className="mt-3 flex flex-col gap-2">
                {categories.map(([category, count]) => (
                  <li key={category} className="flex justify-between gap-3 text-[14px]">
                    <span>{category}</span>
                    <span className="text-ink-faint">
                      {t("reader.annualMonthCount", { count })}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[14px] text-ink-soft">
                {t("reader.annualNoCategories")}
              </p>
            )}
          </div>

          <div className="border-2 border-line bg-surface p-5">
            <h3 className="font-display text-[20px] font-bold">
              {t("reader.annualRecent")}
            </h3>
            {finished.length ? (
              <ul className="mt-3 flex flex-col gap-2">
                {finished.slice(0, 20).map((entry) => (
                  <li key={entry.book.id} className="text-[14px]">
                    <Link
                      href={`/libro/${entry.book.id}`}
                      className="font-semibold underline underline-offset-2 hover:text-accent"
                    >
                      {entry.book.title}
                    </Link>
                    <span className="text-ink-faint"> · {entry.book.author}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[14px] text-ink-soft">
                {t("reader.annualEmptyBooks")}
              </p>
            )}
          </div>
        </section>

        <p className="text-[14px]">
          <Link
            href="/mi-biblioteca/diario"
            className="font-semibold underline underline-offset-2 hover:text-accent"
          >
            {t("reader.diaryTab")}
          </Link>
        </p>
      </div>
    </PageTransition>
  );
}