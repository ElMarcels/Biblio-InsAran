CREATE TABLE "StudyNotebook" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "memory" TEXT NOT NULL DEFAULT '',
    "summaryStyle" TEXT NOT NULL DEFAULT 'outline',
    "summaryLength" TEXT NOT NULL DEFAULT 'medium',
    "quizDifficulty" TEXT NOT NULL DEFAULT 'medium',
    "quizCount" INTEGER NOT NULL DEFAULT 10,
    "flashcardCount" INTEGER NOT NULL DEFAULT 12,
    "guideQuestionCount" INTEGER NOT NULL DEFAULT 8,
    "bookId" TEXT,
    "ownerUserId" TEXT,
    "ownerReaderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StudyNotebook_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudyMessage" (
    "id" TEXT NOT NULL,
    "notebookId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudyMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudyArtifact" (
    "id" TEXT NOT NULL,
    "notebookId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudyArtifact_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StudyNotebook_ownerUserId_updatedAt_idx" ON "StudyNotebook"("ownerUserId", "updatedAt");
CREATE INDEX "StudyNotebook_ownerReaderId_updatedAt_idx" ON "StudyNotebook"("ownerReaderId", "updatedAt");
CREATE INDEX "StudyNotebook_bookId_idx" ON "StudyNotebook"("bookId");
CREATE INDEX "StudyMessage_notebookId_createdAt_idx" ON "StudyMessage"("notebookId", "createdAt");
CREATE INDEX "StudyArtifact_notebookId_createdAt_idx" ON "StudyArtifact"("notebookId", "createdAt");

ALTER TABLE "StudyNotebook" ADD CONSTRAINT "StudyNotebook_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StudyNotebook" ADD CONSTRAINT "StudyNotebook_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudyNotebook" ADD CONSTRAINT "StudyNotebook_ownerReaderId_fkey" FOREIGN KEY ("ownerReaderId") REFERENCES "Reader"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudyMessage" ADD CONSTRAINT "StudyMessage_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "StudyNotebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudyArtifact" ADD CONSTRAINT "StudyArtifact_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "StudyNotebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;