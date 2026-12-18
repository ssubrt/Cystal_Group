"use client";

import { BarChart3, CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { firstReviewMonth, formatMonth } from "@/lib/review";

export function ReviewMonth({ month, current, previous, next, children }: {
  month: string;
  current: string;
  previous: string | null;
  next: string | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function navigate(destination: string) {
    if (!pending && destination !== month) startTransition(() => router.push(`/manager?month=${destination}`, { scroll: false }));
  }

  function arrow(month: string | null, name: string, Icon: typeof ChevronLeft) {
    const icon = <Icon size={17} aria-hidden="true" />;
    if (!month) return <span className="month-disabled">{icon}</span>;
    const href = `/manager?month=${month}`;
    return (
      <Link href={href} scroll={false} aria-label={name} aria-disabled={pending || undefined} onNavigate={(event) => {
        event.preventDefault();
        navigate(month);
      }}>
        {icon}
      </Link>
    );
  }

  return (
    <>
      <div className="page-heading">
        <div><h1>Team reviews</h1><p className="page-description">Write monthly reviews and track your team’s progress.</p></div>
        <div className="review-navigation">
          <nav className="month-picker" aria-label="Review month">
            {arrow(previous, "Previous month", ChevronLeft)}
            <MonthJump key={month} month={month} current={current} navigate={navigate} pending={pending} />
            {arrow(next, "Next month", ChevronRight)}
          </nav>
          <a className="button button-secondary" href="#reports"><BarChart3 size={17} aria-hidden="true" /> Reports</a>
        </div>
      </div>
      {pending ? <ReviewMonthLoading /> : children}
    </>
  );
}

const monthNames = Array.from({ length: 12 }, (_, index) => {
  const number = String(index + 1).padStart(2, "0");
  return { number, name: new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(new Date(`2000-${number}-01`)) };
});

function MonthJump({ month, current, navigate, pending }: {
  month: string; current: string; navigate: (month: string) => void; pending: boolean;
}) {
  const [year, setYear] = useState(month.slice(0, 4));
  const [number, setNumber] = useState(month.slice(5));
  const [currentYear, currentNumber] = current.split("-");
  const lastMonth = year === currentYear ? currentNumber : "12";
  const selected = number > lastMonth ? lastMonth : number;
  const firstYear = Number(firstReviewMonth.slice(0, 4));
  const details = useRef<HTMLDetailsElement>(null);

  return (
    <details className="month-jump" ref={details}>
      <summary aria-label={`Choose month and year, ${formatMonth(month)}`}>
        <CalendarDays size={16} aria-hidden="true" />{formatMonth(month)}<ChevronDown size={13} aria-hidden="true" />
      </summary>
      <form className="month-jump-panel" onSubmit={(event) => {
        event.preventDefault();
        if (details.current) details.current.open = false;
        navigate(`${year}-${selected}`);
      }}>
        <label>Month<select value={selected} onChange={(event) => setNumber(event.target.value)}>
          {monthNames.map(({ number, name }) => <option key={number} value={number} disabled={number > lastMonth}>{name}</option>)}
        </select></label>
        <label>Year<select value={year} onChange={(event) => setYear(event.target.value)}>
          {Array.from({ length: Number(currentYear) - firstYear + 1 }, (_, index) => {
            const option = Number(currentYear) - index;
            return <option key={option} value={option}>{option}</option>;
          })}
        </select></label>
        <button type="submit" className="button button-primary" disabled={pending}>View month</button>
      </form>
    </details>
  );
}

export function ReviewMonthLoading() {
  return (
    <div role="status">
      <span className="sr-only">Loading monthly reviews…</span>
      <div className="review-month-skeleton" aria-hidden="true">
        <div className="cycle-banner skeleton-cycle">
          <div>
            <span className="shimmer-block" />
            <span className="shimmer-block skeleton-cycle-title" />
            <span className="shimmer-block" />
            <span className="shimmer-block skeleton-cycle-button" />
          </div>
          <div className="cycle-progress"><span className="shimmer-block" /><span className="shimmer-block" /></div>
        </div>
        <div className="stats">
          {Array.from({ length: 3 }, (_, index) => (
            <div className="panel stat" key={index}>
              <span className="stat-icon shimmer-block" />
              <div><span className="shimmer-block" /><span className="shimmer-block" /></div>
            </div>
          ))}
        </div>
        <div className="panel team-panel">
          <div className="section-top">
            <div><span className="shimmer-block" /><span className="shimmer-block" /></div>
            <div className="table-controls"><span className="shimmer-block" /><span className="shimmer-block" /></div>
          </div>
          <div className="skeleton-table-header">
            {Array.from({ length: 5 }, (_, index) => <span className="shimmer-block" key={index} />)}
          </div>
          {Array.from({ length: 5 }, (_, index) => (
            <div className="skeleton-row" key={index}>
              <div className="person"><span className="avatar shimmer-block" /><div><span className="shimmer-block" /><span className="shimmer-block" /></div></div>
              <span className="shimmer-block" />
              <span className="shimmer-block" />
              <span className="shimmer-block" />
              <span className="shimmer-block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
