import "dotenv/config";
import { db, withTransaction } from "../lib/db.ts";
import { employees, manager } from "../lib/demo-accounts.ts";
import { currentMonth, monthDate, shiftMonth } from "../lib/review.ts";

const examples = {
  Warehouse: [
    "Kept the dispatch staging area organised during the morning rush and flagged two label discrepancies before loading. Next month, document recurring discrepancies in the shift handover so the next crew can follow up.",
    "Completed the end-of-shift inventory reconciliation on time and helped the evening team resolve a location mismatch. For the next cycle, log bin changes as they happen so the count is easier to verify.",
  ],
  Transport: [
    "Updated drivers promptly when pickup windows changed and recorded the revised arrival times in the dispatch log. Next month, confirm schedule changes with the receiving site before drivers leave.",
    "Spotted a mismatch between the route sheet and the manifest and resolved it before departure. Next cycle, add the same cross-check to the handover checklist.",
  ],
  "Quality & Safety": [
    "Caught a missing temperature entry during the daily audit and followed up with the shift lead before release. Next month, share a short example of a complete log at the team briefing.",
    "Closed the weekly inspection actions on schedule and handed over clear notes on the remaining follow-ups. Next cycle, record the owner and due date in each open item.",
  ],
  "Customer Operations": [
    "Kept customers informed about two delayed deliveries and documented the updates clearly for the next shift. Next month, include a confirmed follow-up time in each delay notification.",
    "Resolved an order discrepancy with dispatch and captured the resolution in the customer record. Next cycle, verify receipt of the updated details on urgent cases.",
  ],
} as const;

async function seed() {
  const cycle = currentMonth();
  const now = new Date();
  const data = employees.flatMap((employee, index) =>
    Array.from({ length: 5 }, (_, offset) => {
      if (offset === 0 && index % 5 < 2) return [];
      if (offset > 2 && index > 7) return [];
      const month = monthDate(shiftMonth(cycle, -offset));
      const publishedAt = offset === 0 ? now : new Date(month);
      if (offset > 0) publishedAt.setUTCDate(24);
      const comments = examples[employee.department as keyof typeof examples];

      return [{
        employeeId: employee.id,
        managerId: manager.id,
        month: month.toISOString().slice(0, 10),
        outputQuality: 3 + (index + 2 * offset) % 3,
        attendance: 4 + (index + offset) % 2,
        teamwork: 3 + (2 * index + offset) % 3,
        comment: comments[(index + offset) % comments.length],
        publishedAt,
      }];
    }).flat(),
  );

  const pool = db();
  try {
    await withTransaction(pool, async (client) => {
      await client.query(`
        INSERT INTO public."User" ("id", "name", "department", "title", "role")
        SELECT x.id, x.name, x.department, x.title, x.role::public."Role"
        FROM jsonb_to_recordset($1::jsonb) AS x(id text, name text, department text, title text, role text)
        ON CONFLICT ("id") DO NOTHING
      `, [JSON.stringify([manager, ...employees])]);
      await client.query(`
        INSERT INTO public."Review" (
          "id", "employeeId", "managerId", "month", "outputQuality", "attendance", "teamwork", "comment", "publishedAt"
        )
        SELECT gen_random_uuid()::text, x."employeeId", x."managerId", x.month, x."outputQuality",
          x.attendance, x.teamwork, x.comment, x."publishedAt" AT TIME ZONE 'UTC'
        FROM jsonb_to_recordset($1::jsonb) AS x(
          "employeeId" text, "managerId" text, month date, "outputQuality" integer,
          attendance integer, teamwork integer, comment text, "publishedAt" timestamptz
        )
        ON CONFLICT ("employeeId", "month") DO NOTHING
      `, [JSON.stringify(data)]);
    });
    console.log("Demo manager, 20 employees and sample review history are ready.");
  } finally {
    await pool.end();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
