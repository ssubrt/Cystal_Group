
ALTER TABLE "Review"
  ADD COLUMN "nextStep" VARCHAR(500),
  ADD COLUMN "acknowledgedAt" TIMESTAMP(3),
  ADD CONSTRAINT "Review_acknowledgment_has_next_step"
    CHECK ("acknowledgedAt" IS NULL OR ("nextStep" IS NOT NULL AND length(btrim("nextStep")) > 0));

CREATE TABLE "ReviewDraft" (
  "managerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "employeeId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "month" DATE NOT NULL,
  "outputQuality" INTEGER CHECK ("outputQuality" BETWEEN 1 AND 5),
  "attendance" INTEGER CHECK ("attendance" BETWEEN 1 AND 5),
  "teamwork" INTEGER CHECK ("teamwork" BETWEEN 1 AND 5),
  "comment" VARCHAR(1500) NOT NULL,
  "nextStep" VARCHAR(500) NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "ReviewDraft_pkey" PRIMARY KEY ("managerId", "employeeId", "month"),
  CONSTRAINT "ReviewDraft_month_starts_on_first" CHECK (EXTRACT(DAY FROM "month") = 1)
);

CREATE INDEX "ReviewDraft_employeeId_month_idx" ON "ReviewDraft"("employeeId", "month");
ALTER TABLE "ReviewDraft" ENABLE ROW LEVEL SECURITY;

