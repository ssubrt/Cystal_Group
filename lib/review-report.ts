import "server-only";
import { db, type User } from "./db";
import type { Scores } from "./review";

type RosterMember = Pick<User, "id" | "name" | "department" | "title"> & {
  review: (Scores & {
    comment: string;
    nextStep: string | null;
    publishedAt: string;
    acknowledgedAt: string | null;
  }) | null;
};

export async function getTeamForMonth(month: string) {
  const { rows } = await db().query<RosterMember>(`
    SELECT u."id", u."name", u."department", u."title",
      CASE WHEN r."id" IS NOT NULL THEN jsonb_build_object(
        'outputQuality', r."outputQuality", 'attendance', r."attendance", 'teamwork', r."teamwork",
        'comment', r."comment", 'nextStep', r."nextStep",
        'publishedAt', r."publishedAt" AT TIME ZONE 'UTC', 'acknowledgedAt', r."acknowledgedAt" AT TIME ZONE 'UTC'
      ) END AS review
    FROM public."User" u
    LEFT JOIN public."Review" r ON r."employeeId" = u."id" AND r."month" = $1::date
    WHERE u."role" = 'EMPLOYEE' ORDER BY u."name"
  `, [`${month}-01`]);
  return rows;
}

export async function getCycleCounts(months: string[]) {
  if (!months.length) return new Map<string, number>();
  const { rows } = await db().query<{ month: string; count: number }>(`
    SELECT to_char(r."month", 'YYYY-MM') AS month, count(*)::int AS count
    FROM public."Review" r JOIN public."User" employee ON employee."id" = r."employeeId"
    WHERE r."month" = ANY($1::date[]) AND employee."role" = 'EMPLOYEE'
    GROUP BY r."month"
  `, [months.map((month) => `${month}-01`)]);
  return new Map(rows.map(({ month, count }) => [month, count]));
}
