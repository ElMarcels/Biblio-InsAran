import Link from "next/link";

import { BookCover } from "@/components/BookCover";
import { EmptyState } from "@/components/EmptyState";
import { PageTransition } from "@/components/PageTransition";
import { ReadingJournalForm } from "@/components/reader/ReadingJournalForm";
import { getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";
import { requireReader } from "@/lib/reader-auth";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("reader.diaryTitle") };
}

export default async function ReadingJournalPage() {
  const reader = await requireReader();
  const t = await getT();
  const entries = await prisma.readingJournal.findMany({
    where: { readerId: reader.id },
    orderBy: { updatedAt: "desc" },
    include: {
      book: {
        select: { id: true, title: true, author: true, category: true, coverUrl: true },
      },
    },
  });

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <header>
          <h2 className="font-display text-[26px] font-bold">{t("reader.diaryTitle")}</h2>
          <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">
            {t("reader.diaryLead")}
          </p>
        </header>

        {entries.length === 0 ? (
          <EmptyState
            title={t("reader.diaryEmptyTitle")}
            description={t("reader.diaryEmptyLead")}
            action={
              <Link href="/catalogo" className="btn-outline">
                {t("book.catalogo")}
              </Link>
            }
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {entries.map((entry) => (
              <li key={entry.id} className="overflow-hidden border-2 border-line bg-surface">
                <div className="flex flex-wrap items-center gap-4 p-4">
                  <Link href={`/libro/${entry.book.id}`} className="w-16 shrink-0">
                    <BookCover
                      title={entry.book.title}
                      author={entry.book.author}
                      category={entry.book.category}
                      src={entry.book.coverUrl}
                      size="sm"
                    />
                  </Link>
                  <div className="min-w-[180px] flex-1">
                    <Link
                      href={`/libro/${entry.book.id}`}
                      className="font-display text-[18px] font-bold hover:text-accent"
                    >
                      {entry.book.title}
                    </Link>
                    <p className="text-[13px] text-ink-faint">{entry.book.author}</p>
                  </div>
                  <span className="tag-muted">
                    {t(entry.status === "FINISHED" ? "reader.readingFinished" : "reader.readingStarted")}
                  </span>
                </div>
                <ReadingJournalForm
                  bookId={entry.bookId}
                  status={entry.status}
                  progress={entry.progress}
                  notes={entry.notes ?? ""}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageTransition>
  );
}