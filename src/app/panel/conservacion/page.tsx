import { ConservationReportForm } from "@/components/forms/ConservationReportForm";
import { PageTransition } from "@/components/PageTransition";
import { ConservationStatusForm } from "@/components/panel/ConservationStatusForm";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import {
  type ConservationIssueType,
  type ConservationReportStatus,
} from "@/lib/conservation";
import { getT } from "@/lib/i18n/server";
import type { TranslationKey } from "@/lib/i18n/translate";
import { prisma } from "@/lib/prisma";

const ISSUE_LABELS: Record<ConservationIssueType, TranslationKey> = {
  DAMAGE: "panel.conservation.issue.DAMAGE",
  REPAIR: "panel.conservation.issue.REPAIR",
  LOST: "panel.conservation.issue.LOST",
  REPLACEMENT: "panel.conservation.issue.REPLACEMENT",
};

const STATUS_LABELS: Record<ConservationReportStatus, TranslationKey> = {
  OPEN: "panel.conservation.status.OPEN",
  IN_PROGRESS: "panel.conservation.status.IN_PROGRESS",
  RESOLVED: "panel.conservation.status.RESOLVED",
};

const PRIORITY_LABELS: Record<ConservationIssueType, TranslationKey> = {
  DAMAGE: "panel.conservation.priority.high",
  LOST: "panel.conservation.priority.high",
  REPAIR: "panel.conservation.priority.medium",
  REPLACEMENT: "panel.conservation.priority.planned",
};

const STATUS_ORDER: Record<ConservationReportStatus, number> = {
  OPEN: 0,
  IN_PROGRESS: 1,
  RESOLVED: 2,
};

const ISSUE_ORDER: Record<ConservationIssueType, number> = {
  DAMAGE: 0,
  LOST: 0,
  REPAIR: 1,
  REPLACEMENT: 2,
};

export async function generateMetadata() {
  const t = await getT();
  return { title: t("panel.conservation.title") };
}

export default async function ConservationPage() {
  await requireUser();
  const [t, books, reports] = await Promise.all([
    getT(),
    prisma.book.findMany({
      orderBy: [{ title: "asc" }],
      select: { id: true, title: true, recordNumber: true },
    }),
    prisma.conservationReport.findMany({
      orderBy: [{ reportedAt: "desc" }],
      include: {
        book: { select: { id: true, title: true, recordNumber: true } },
        createdBy: { select: { displayName: true } },
      },
    }),
  ]);

  const openCount = reports.filter((report) => report.status === "OPEN").length;
  const inProgressCount = reports.filter((report) => report.status === "IN_PROGRESS").length;
  const resolvedCount = reports.filter((report) => report.status === "RESOLVED").length;
  const prioritizedReports = [...reports].sort((a, b) => {
    const statusOrder = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusOrder !== 0) return statusOrder;
    const issueOrder = ISSUE_ORDER[a.type] - ISSUE_ORDER[b.type];
    if (issueOrder !== 0) return issueOrder;
    return a.status === "RESOLVED"
      ? b.reportedAt.getTime() - a.reportedAt.getTime()
      : a.reportedAt.getTime() - b.reportedAt.getTime();
  });

  return (
    <PageTransition>
      <div className="flex flex-col gap-8">
        <header>
          <p className="micro mb-1.5">{t("panel.conservation.eyebrow")}</p>
          <h2 className="font-display text-[26px] font-bold">
            {t("panel.conservation.title")}
          </h2>
          <p className="mt-1.5 max-w-3xl text-[14px] text-ink-soft">
            {t("panel.conservation.intro")}
          </p>
        </header>

        <section className="grid gap-3 sm:grid-cols-3" aria-label={t("panel.conservation.summary")}>
          {[
            ["panel.conservation.status.OPEN", openCount],
            ["panel.conservation.status.IN_PROGRESS", inProgressCount],
            ["panel.conservation.status.RESOLVED", resolvedCount],
          ].map(([label, count]) => (
            <div key={label} className="border-2 border-line bg-surface p-4">
              <p className="micro">{t(label as TranslationKey)}</p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums">{count}</p>
            </div>
          ))}
        </section>

        <section className="grid items-start gap-8 xl:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.25fr)]">
          <div className="border-2 border-line bg-surface p-5 sm:p-6">
            <h3 className="mb-4 font-display text-[20px] font-bold">
              {t("panel.conservation.newReport")}
            </h3>
            {books.length > 0 ? (
              <ConservationReportForm books={books} />
            ) : (
              <p className="text-[14px] text-ink-soft">
                {t("panel.conservation.noBooks")}
              </p>
            )}
          </div>

          <section aria-labelledby="conservation-reports-heading">
            <h3 id="conservation-reports-heading" className="mb-4 font-display text-[20px] font-bold">
              {t("panel.conservation.history")}
            </h3>
            {reports.length === 0 ? (
              <p className="border-2 border-line bg-surface p-5 text-[14px] text-ink-faint">
                {t("panel.conservation.empty")}
              </p>
            ) : (
              <ul className="flex flex-col gap-4">
                {prioritizedReports.map((report) => (
                  <li key={report.id} className="border-2 border-line bg-surface p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="font-display text-[17px] font-bold">
                          {report.book.title}
                        </h4>
                        <p className="mt-1 text-[12px] text-ink-faint">
                          {t(ISSUE_LABELS[report.type])} · {formatDate(report.reportedAt)}
                          {report.book.recordNumber ? ` · ${report.book.recordNumber}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <span className="tag-muted">{t(STATUS_LABELS[report.status])}</span>
                        <span className="tag-accent">{t(PRIORITY_LABELS[report.type])}</span>
                      </div>
                    </div>
                    <p className="mt-4 whitespace-pre-wrap text-[14px] leading-relaxed text-ink-soft">
                      {report.description}
                    </p>
                    <p className="mt-3 text-[12px] text-ink-faint">
                      {t("panel.conservation.reportedBy", {
                        name: report.createdBy?.displayName ?? t("panel.conservation.unknownAuthor"),
                      })}
                    </p>
                    <div className="mt-4 border-t border-hairline pt-4">
                      <ConservationStatusForm
                        key={`${report.id}:${report.status}`}
                        id={report.id}
                        status={report.status}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      </div>
    </PageTransition>
  );
}