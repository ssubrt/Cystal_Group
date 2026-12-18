"use client";

import Link from "next/link";
import { ArrowUpRight, Check, Clock3, Search, SearchX } from "lucide-react";
import { useState } from "react";
import { Avatar } from "./avatar";

export type TeamMember = {
  id: string; name: string; department: string; title: string; score: number | null;
};

export function TeamTable({ team, month, pendingOnly }: { team: TeamMember[]; month: string; pendingOnly: boolean }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(pendingOnly ? "pending" : "all");
  const search = query.trim().toLowerCase();
  const rows = team.filter((person) => {
    const matchesSearch = `${person.name} ${person.department} ${person.title}`.toLowerCase().includes(search);
    return matchesSearch && (status === "all" || (status === "published") === (person.score !== null));
  });

  return (
    <section className="panel team-panel" aria-labelledby="team-heading">
      <header className="section-top">
        <div><h2 id="team-heading">Team members</h2><p>Choose an employee to write or view their monthly review.</p></div>
        <div className="table-controls">
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <input type="search" aria-label="Search team members" placeholder="Search team…" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <select className="status-filter" aria-label="Review status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option><option value="pending">Pending</option><option value="published">Published</option>
          </select>
        </div>
      </header>
      <table className="team-table">
        <thead><tr><th scope="col">Employee</th><th scope="col">Department</th><th scope="col">Status</th><th scope="col">Avg. score</th><th scope="col"><span className="sr-only">Review</span></th></tr></thead>
        <tbody>
          {rows.map((person) => {
            const reviewed = person.score !== null;
            const label = reviewed ? "View review" : "Write review";
            return (
              <tr key={person.id}>
                <th scope="row"><div className="person"><Avatar name={person.name} /><div><strong>{person.name}</strong><small>{person.title}</small></div></div></th>
                <td className="department-cell">{person.department}</td>
                <td><span className={`status ${reviewed ? "status-published" : "status-pending"}`}>
                  {reviewed ? <Check size={13} aria-hidden="true" /> : <Clock3 size={13} aria-hidden="true" />}{reviewed ? "Published" : "Pending"}
                </span></td>
                <td className="score-cell">{reviewed ? <><strong>{person.score?.toFixed(1)}</strong><span> / 5</span></> : "—"}</td>
                <td className="review-cell"><Link href={`/manager/reviews/${person.id}?month=${month}`} className="table-link" aria-label={`${label} for ${person.name}`}>
                  <span>{label}</span><ArrowUpRight size={15} aria-hidden="true" />
                </Link></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && <div className="empty-state"><SearchX size={24} aria-hidden="true" /><h3>{team.length ? "No matching employees" : "No team members yet"}</h3><p>{team.length ? "Try a different search or review status." : "Seed the demo database to add the team."}</p></div>}
      <footer className="table-footer" aria-live="polite">{rows.length} of {team.length} employees</footer>
    </section>
  );
}
