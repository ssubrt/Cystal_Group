import { getTeamForMonth } from "@/lib/review-report";
import { average, validMonth } from "@/lib/review";
import { getUser } from "@/lib/session";

function csvCell(value: string | number) {
  const text = String(value);
  const escaped = typeof value === "string" && /^[\u0000-\u0020]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${escaped.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return new Response("Sign in to download reports.", { status: 401 });
  if (user.role !== "MANAGER") return new Response("Manager access required.", { status: 403 });

  const month = new URL(request.url).searchParams.get("month");
  if (!validMonth(month)) return new Response("Choose a valid review month.", { status: 400 });

  const roster = await getTeamForMonth(month);
  const header = ["Month", "Employee", "Department", "Role", "Status", "Output quality", "Attendance", "Teamwork", "Average", "Manager feedback", "Next step", "Published at (UTC)", "Acknowledged at (UTC)"];
  const rows = roster.map(({ name, department, title, review }) => [
    month, name, department, title, review ? "Published" : "Pending",
    review?.outputQuality ?? "", review?.attendance ?? "", review?.teamwork ?? "", review ? average(review).toFixed(1) : "",
    review?.comment ?? "", review?.nextStep ?? "", review?.publishedAt ?? "", review?.acknowledgedAt ?? "",
  ]);
  const body = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");

  return new Response(`\uFEFF${body}\r\n`, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="crystal-reviews-${month}.csv"`,
    "Cache-Control": "private, no-store",
  } });
}
