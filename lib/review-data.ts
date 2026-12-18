import "server-only";
import { db, type Role, type User } from "./db";
import type { SavedDraft, Scores } from "./review";

type PublishedReview = Scores & {
  id: string;
  month: string;
  comment: string;
  nextStep: string | null;
  publishedAt: Date;
  acknowledgedAt: Date | null;
  managerName: string;
};

const publishedReviewColumns = `
  r."id", to_char(r."month", 'YYYY-MM') AS month, r."outputQuality", r."attendance", r."teamwork",
  r."comment", r."nextStep", r."publishedAt" AT TIME ZONE 'UTC' AS "publishedAt",
  r."acknowledgedAt" AT TIME ZONE 'UTC' AS "acknowledgedAt", manager."name" AS "managerName"
`;

export async function findUser(id: string, role?: Role) {
  const { rows: [user] } = await db().query<User>(`
    SELECT "id", "name", "department", "title", "role" FROM public."User"
    WHERE "id" = $1 AND ($2::public."Role" IS NULL OR "role" = $2)
  `, [id, role ?? null]);
  return user ?? null;
}

export async function getEmployeeReviews(employeeId: string) {
  const { rows } = await db().query<PublishedReview>(`
    SELECT ${publishedReviewColumns}
    FROM public."Review" r JOIN public."User" manager ON manager."id" = r."managerId"
    WHERE r."employeeId" = $1 ORDER BY r."month" DESC
  `, [employeeId]);
  return rows;
}

export async function getPublishedReview(employeeId: string, month: string) {
  const { rows: [review] } = await db().query<PublishedReview>(`
    SELECT ${publishedReviewColumns}
    FROM public."Review" r JOIN public."User" manager ON manager."id" = r."managerId"
    WHERE r."employeeId" = $1 AND r."month" = $2::date
  `, [employeeId, `${month}-01`]);
  return review ?? null;
}

export async function getReviewDraft(managerId: string, employeeId: string, month: string) {
  const { rows: [draft] } = await db().query<SavedDraft>(`
    SELECT "outputQuality", "attendance", "teamwork", "comment", "nextStep", "revision"
    FROM public."ReviewDraft" WHERE "managerId" = $1 AND "employeeId" = $2 AND "month" = $3::date
  `, [managerId, employeeId, `${month}-01`]);
  return draft ?? null;
}
