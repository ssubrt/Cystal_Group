import Link from "next/link";
import { ArrowRight, Check, CircleCheck, Clock3, UsersRound } from "lucide-react";
import { Suspense } from "react";
import { TeamTable } from "@/components/team-table";
import { LoadingState, Workspace } from "@/components/workspace";
import { average, currentMonth, firstReviewMonth, formatMonth, shiftMonth, validMonth } from "@/lib/review";
import { getCycleCounts, getTeamForMonth } from "@/lib/review-report";
import { requireRole } from "@/lib/session";
import { MonthlyReports, OverdueReminder } from "./monthly-reports";
import { ReviewMonth, ReviewMonthLoading } from "./review-month";

export const metadata = { title: "Team reviews" };

async function ManagerDashboard({ searchParams }: PageProps<"/manager">) {
  const [user, query] = await Promise.all([requireRole("MANAGER"), searchParams]);
  const current = currentMonth();
  const month = validMonth(query.month) ? query.month : current;
  const previous = shiftMonth(month, -1);

  return (
    <Workspace user={user} section="Team reviews">
      <ReviewMonth month={month} current={current} previous={validMonth(previous) ? previous : null}
        next={month < current ? shiftMonth(month, 1) : null}>
        <Suspense key={month} fallback={<ReviewMonthLoading />}>
          <MonthlyReviews month={month} current={current} publishedId={query.published} pendingOnly={query.filter === "pending"} />
        </Suspense>
      </ReviewMonth>
    </Workspace>
  );
}

async function MonthlyReviews({ month, current, publishedId, pendingOnly }: {
  month: string;
  current: string;
  publishedId?: string | string[];
  pendingOnly: boolean;
}) {
  const months = Array.from({ length: 6 }, (_, offset) => shiftMonth(month, -offset)).filter((value) => value >= firstReviewMonth);
  const [records, counts] = await Promise.all([getTeamForMonth(month), getCycleCounts(months.slice(1))]);
  const team = records.map(({ review, ...person }) => ({
    ...person, score: review ? average(review) : null,
  }));
  const firstPending = team.find((person) => person.score === null);
  const published = team.filter((person) => person.score !== null).length;
  const percent = team.length ? Math.round(published / team.length * 100) : 0;
  const justPublished = team.find((person) => person.id === publishedId && person.score !== null);
  const monthLabel = formatMonth(month);
  const cycles = months.map((value) => ({ month: value, published: value === month ? published : counts.get(value) ?? 0, total: team.length }));
  const overdue = cycles.find((cycle) => cycle.month < current && cycle.published < cycle.total);
  const departments = new Map<string, { name: string; published: number; total: number }>();
  for (const member of team) {
    const row = departments.get(member.department) ?? { name: member.department, published: 0, total: 0 };
    row.total += 1;
    if (member.score !== null) row.published += 1;
    departments.set(member.department, row);
  }

  return (
    <>
      {justPublished && <p className="success-message" role="status"><CircleCheck size={18} aria-hidden="true" /> Review for {justPublished.name} published.</p>}
      {overdue && <OverdueReminder month={overdue.month} pending={overdue.total - overdue.published} />}

      <section className="cycle-banner" aria-labelledby="cycle-heading">
        <div className="cycle-info">
          <p className="eyebrow"><span />{month === current ? "CURRENT REVIEW CYCLE" : "REVIEW CYCLE"}</p>
          <h2 id="cycle-heading">{monthLabel}</h2>
          <p>{published} of {team.length} reviews published</p>
          {firstPending && <Link className="button cycle-button" href={`/manager/reviews/${firstPending.id}?month=${month}`}>Write next review <ArrowRight size={17} aria-hidden="true" /></Link>}
        </div>
        <div className="cycle-progress">
          <div><strong>{percent}%</strong><span>complete</span></div>
          <progress aria-label="Review cycle completion" value={percent} max={100}>{percent}%</progress>
        </div>
      </section>

      <div className="stats">
        <Stat icon={UsersRound} tone="blue" label="Team members" value={team.length} />
        <Stat icon={Check} tone="green" label="Published" value={published} />
        <Stat icon={Clock3} tone="amber" label="Pending" value={team.length - published} />
      </div>

      <TeamTable key={`${month}-${pendingOnly}`} team={team} month={month} pendingOnly={pendingOnly} />
      <MonthlyReports month={month} cycles={cycles} departments={[...departments.values()].sort((a, b) => a.name.localeCompare(b.name))} />
    </>
  );
}

function Stat({ icon: Icon, tone, label, value }: { icon: typeof UsersRound; tone: string; label: string; value: number }) {
  return <div className="panel stat"><span className={`stat-icon ${tone}`}><Icon size={21} aria-hidden="true" /></span><div><span>{label}</span><strong>{value}</strong></div></div>;
}

export default function Page(props: PageProps<"/manager">) {
  return <Suspense fallback={<LoadingState />}><ManagerDashboard {...props} /></Suspense>;
}
