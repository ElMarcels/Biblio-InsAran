CREATE TYPE "ReadingStatus" AS ENUM ('STARTED', 'FINISHED');

ALTER TABLE "Collection"
ADD COLUMN "course" TEXT,
ADD COLUMN "academicYear" TEXT;

CREATE INDEX "Collection_academicYear_course_idx" ON "Collection"("academicYear", "course");

CREATE TABLE "ReadingJournal" (
    "id" TEXT NOT NULL,
    "readerId" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "status" "ReadingStatus" NOT NULL DEFAULT 'STARTED',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReadingJournal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReadingJournal_readerId_bookId_key" ON "ReadingJournal"("readerId", "bookId");
CREATE INDEX "ReadingJournal_readerId_status_idx" ON "ReadingJournal"("readerId", "status");
CREATE INDEX "ReadingJournal_bookId_idx" ON "ReadingJournal"("bookId");

ALTER TABLE "ReadingJournal"
ADD CONSTRAINT "ReadingJournal_readerId_fkey"
FOREIGN KEY ("readerId") REFERENCES "Reader"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ReadingJournal"
ADD CONSTRAINT "ReadingJournal_bookId_fkey"
FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;