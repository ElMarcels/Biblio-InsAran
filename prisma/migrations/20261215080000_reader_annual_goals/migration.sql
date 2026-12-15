CREATE TABLE "ReadingGoal" (
    "id" TEXT NOT NULL,
    "readerId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "targetBooks" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReadingGoal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReadingGoal_readerId_year_key" ON "ReadingGoal"("readerId", "year");

ALTER TABLE "ReadingGoal"
ADD CONSTRAINT "ReadingGoal_readerId_fkey"
FOREIGN KEY ("readerId") REFERENCES "Reader"("id") ON DELETE CASCADE ON UPDATE CASCADE;