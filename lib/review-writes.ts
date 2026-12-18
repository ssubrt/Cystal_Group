import "server-only";
import type { PoolClient } from "pg";
import type { DraftFields, SavedDraft, Scores } from "./review";

type ReviewKey = [employeeId: string, month: string];
type DraftKey = [...ReviewKey, managerId: string];

export async function lockReviewEmployee(client: PoolClient, employeeId: string) {
  // Draft saves and publishing take the same lock for each employee.
  const result = await client.query(`
    SELECT "id" FROM public."User" WHERE "id" = $1 AND "role" = 'EMPLOYEE' FOR UPDATE
  `, [employeeId]);
  return result.rowCount === 1;
}

export async function isPublished(client: PoolClient, key: ReviewKey) {
  const result = await client.query(`
    SELECT 1 FROM public."Review" WHERE "employeeId" = $1 AND "month" = $2::date
  `, key);
  return result.rowCount === 1;
}

export async function readDraft(client: PoolClient, key: DraftKey) {
  const { rows: [draft] } = await client.query<SavedDraft>(`
    SELECT "outputQuality", "attendance", "teamwork", "comment", "nextStep", "revision"
    FROM public."ReviewDraft" WHERE "employeeId" = $1 AND "month" = $2::date AND "managerId" = $3
  `, key);
  return draft;
}

export async function upsertDraft(client: PoolClient, key: DraftKey, draft: SavedDraft) {
  await client.query(`
    INSERT INTO public."ReviewDraft" (
      "employeeId", "month", "managerId", "outputQuality", "attendance", "teamwork", "comment", "nextStep", "revision"
    ) VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8, $9)
    ON CONFLICT ("managerId", "employeeId", "month") DO UPDATE SET
      "outputQuality" = EXCLUDED."outputQuality", "attendance" = EXCLUDED."attendance",
      "teamwork" = EXCLUDED."teamwork", "comment" = EXCLUDED."comment",
      "nextStep" = EXCLUDED."nextStep", "revision" = EXCLUDED."revision"
  `, [...key, draft.outputQuality, draft.attendance, draft.teamwork, draft.comment, draft.nextStep, draft.revision]);
}

export async function insertReview(client: PoolClient, key: DraftKey, fields: Scores & Pick<DraftFields, "comment" | "nextStep">) {
  await client.query(`
    INSERT INTO public."Review" (
      "id", "employeeId", "month", "managerId", "outputQuality", "attendance", "teamwork", "comment", "nextStep", "publishedAt"
    ) VALUES (gen_random_uuid()::text, $1, $2::date, $3, $4, $5, $6, $7, NULLIF($8, ''), CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
  `, [...key, fields.outputQuality, fields.attendance, fields.teamwork, fields.comment, fields.nextStep]);
  await client.query('DELETE FROM public."ReviewDraft" WHERE "employeeId" = $1 AND "month" = $2::date', key.slice(0, 2));
}
