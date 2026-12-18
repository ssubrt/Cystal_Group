import Link from "next/link";
import { AlertCircle, ArrowRight, Download } from "lucide-react";
import { formatMonth } from "@/lib/review";

type Completion = { published: number; total: number };

export function OverdueReminder({ month, pending }: { month: string; pending: number }) {
  return (
    <section className="overdue-reminder" aria-labelledby="overdue-heading">
      <AlertCircle size={21} aria-hidden="true" />
      <div><h2 id="overdue-heading">{pending} overdue {pending === 1 ? "review" : "reviews"}</h2>
        <p>The {formatMonth(month)} cycle closed at the end of the month.</p></div>
      <Link href={`/manager?month=${month}&filter=pending#team-heading`}>See pending reviews <ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  );
}

export function MonthlyReports({ month, cycles, departments }: {
  month: string;
  cycles: (Completion & { month: string })[];
  departments: (Completion & { name: string })[];
}) {
  return (
    <section className="monthly-reports" id="reports" aria-labelledby="reports-heading">
      <div className="reports-heading">
        <div><h2 id="reports-heading">Review reports</h2><p>{formatMonth(month)} · Completion is based on the current roster.</p></div>
        <a className="button button-secondary" href={`/manager/export?month=${month}`} download>
          <Download size={17} aria-hidden="true" /> Download monthly CSV
        </a>
      </div>
      <div className="reports-grid">
        <section className="panel report-panel" aria-labelledby="department-heading">
          <h3 id="department-heading">Completion by department</h3>
          {departments.length ? (
            <ul className="report-list">
              {departments.map(({ name, published, total }) => <CompletionRow key={name} label={name} published={published} total={total} />)}
            </ul>
          ) : <p>No departments in the roster yet.</p>}
        </section>
        <section className="panel report-panel" aria-labelledby="cycle-comparison-heading">
          <h3 id="cycle-comparison-heading">Compare review cycles</h3>
          <ul className="report-list">
            {cycles.map((cycle) => <CompletionRow key={cycle.month} label={formatMonth(cycle.month)}
              published={cycle.published} total={cycle.total} selected={cycle.month === month} />)}
          </ul>
        </section>
      </div>
    </section>
  );
}

function CompletionRow({ label, published, total, selected }: Completion & { label: string; selected?: boolean }) {
  return (
    <li className={selected ? "report-row selected-cycle" : "report-row"}>
      <div><span>{label}</span><strong>{published} / {total}</strong></div>
      <progress aria-label={`${label} completion`} max={total || 1} value={published} />
    </li>
  );
}
