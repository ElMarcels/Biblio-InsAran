import Link from "next/link";

import { EmptyState } from "@/components/EmptyState";
import { PageTransition } from "@/components/PageTransition";
import { getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("schoolReadings.title") };
}

export default async function SchoolReadingsPage() {
  const t = await getT();
  const collections = await prisma.collection.findMany({
    where: {
      ownerReaderId: null,
      course: { not: null },
      academicYear: { not: null },
    },
    orderBy: [
      { academicYear: "desc" },
      { course: "asc" },
      { position: "asc" },
      { name: "asc" },
    ],
    include: { _count: { select: { books: true } } },
  });
  const years = Array.from(
    new Set(
      collections
        .map((collection) => collection.academicYear)
        .filter((year): year is string => Boolean(year)),
    ),
  );

  return (
    <PageTransition>
      <div className="shell flex flex-1 flex-col py-10">
        <header className="mb-8">
          <p className="micro mb-3">{t("schoolReadings.courseLabel")}</p>
          <h1 className="font-display text-[30px] font-bold sm:text-[40px]">
            {t("schoolReadings.title")}
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] text-ink-soft">
            {t("schoolReadings.description")}
          </p>
        </header>

        {collections.length === 0 ? (
          <EmptyState
            title={t("schoolReadings.emptyTitle")}
            description={t("schoolReadings.emptyLead")}
            action={
              <Link href="/catalogo" className="btn-outline">
                {t("book.catalogo")}
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col gap-8">
            {years.map((year) => {
              const courses = Array.from(
                new Set(
                  collections
                    .filter((collection) => collection.academicYear === year)
                    .map((collection) => collection.course)
                    .filter((course): course is string => Boolean(course)),
                ),
              );

              return (
                <section key={year}>
                  <h2 className="mb-4 border-b-2 border-line pb-2 font-display text-[24px] font-bold">
                    {year}
                  </h2>
                  <div className="flex flex-col gap-5">
                    {courses.map((course) => {
                      const courseCollections = collections.filter(
                        (collection) =>
                          collection.academicYear === year && collection.course === course,
                      );

                      return (
                        <section key={course} className="border-2 border-line bg-surface p-4 sm:p-5">
                          <h3 className="font-display text-[20px] font-bold">{course}</h3>
                          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                            {courseCollections.map((collection) => (
                              <li key={collection.id} className="border-2 border-line bg-paper p-4">
                                <Link
                                  href={`/colecciones/${collection.slug}`}
                                  className="font-semibold hover:text-accent"
                                >
                                  {collection.name}
                                </Link>
                                <p className="mt-1 text-[13px] text-ink-faint">
                                  {t("schoolReadings.bookCount", { n: collection._count.books })}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </section>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </PageTransition>
  );
}