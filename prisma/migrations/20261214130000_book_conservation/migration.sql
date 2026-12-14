CREATE TYPE "ConservationIssueType" AS ENUM ('DAMAGE', 'REPAIR', 'LOST', 'REPLACEMENT');
CREATE TYPE "ConservationReportStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

CREATE TABLE "ConservationReport" (
    "id" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "type" "ConservationIssueType" NOT NULL,
    "status" "ConservationReportStatus" NOT NULL DEFAULT 'OPEN',
    "description" TEXT NOT NULL,
    "reportedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "createdById" TEXT,

    CONSTRAINT "ConservationReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ConservationReport_status_reportedAt_idx" ON "ConservationReport"("status", "reportedAt");
CREATE INDEX "ConservationReport_bookId_reportedAt_idx" ON "ConservationReport"("bookId", "reportedAt");

ALTER TABLE "ConservationReport"
ADD CONSTRAINT "ConservationReport_bookId_fkey"
FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ConservationReport"
ADD CONSTRAINT "ConservationReport_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;