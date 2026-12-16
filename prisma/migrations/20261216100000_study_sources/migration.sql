CREATE TABLE "StudySource" (
    "id" TEXT NOT NULL,
    "notebookId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StudySource_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StudySource_notebookId_createdAt_idx" ON "StudySource"("notebookId", "createdAt");

ALTER TABLE "StudySource" ADD CONSTRAINT "StudySource_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "StudyNotebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;