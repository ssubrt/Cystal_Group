-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('MANAGER', 'EMPLOYEE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "role" "Role" NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "managerId" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "outputQuality" INTEGER NOT NULL,
    "attendance" INTEGER NOT NULL,
    "teamwork" INTEGER NOT NULL,
    "comment" VARCHAR(1500) NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiUsage" (
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("day")
);

-- CreateIndex
CREATE INDEX "User_role_name_idx" ON "User"("role", "name");

-- CreateIndex
CREATE INDEX "Review_month_idx" ON "Review"("month");

-- CreateIndex
CREATE UNIQUE INDEX "Review_employeeId_month_key" ON "Review"("employeeId", "month");

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- The application uses a trusted PostgreSQL connection. Supabase Data API roles have no policies.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Review" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AiUsage" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "Review" ADD CONSTRAINT "Review_valid_scores" CHECK (
    "outputQuality" BETWEEN 1 AND 5 AND "attendance" BETWEEN 1 AND 5 AND "teamwork" BETWEEN 1 AND 5
);
ALTER TABLE "Review" ADD CONSTRAINT "Review_month_starts_on_first" CHECK (EXTRACT(DAY FROM "month") = 1);
ALTER TABLE "Review" ADD CONSTRAINT "Review_comment_not_blank" CHECK (length(btrim("comment")) > 0);
