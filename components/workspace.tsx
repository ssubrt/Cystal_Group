import Link from "next/link";
import { Activity, ArrowUpRight, ClipboardList, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "./avatar";
import { Brand } from "./brand";
import { signOut } from "@/app/actions";
import { dashboardFor } from "@/lib/session";
import type { User } from "@/lib/db";

export function Workspace({ user, section, children }: {
  user: User; section: string; children: ReactNode;
}) {
  const manager = user.role === "MANAGER";
  const home = dashboardFor(user.role);
  const label = manager ? "Team reviews" : "My check-ins";
  const NavIcon = manager ? ClipboardList : Activity;

  return (
    <div className="workspace">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar">
        <Link className="brand-link" href={home}><Brand /></Link>
        <nav aria-label="Workspace">
          <p className="side-label">Workspace</p>
          <Link className="nav-link" aria-current={section === label ? "page" : undefined} href={home}>
            <NavIcon size={18} aria-hidden="true" /><span>{label}</span><ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </nav>
        <div className="side-account">
          <Avatar name={user.name} />
          <div><strong>{user.name}</strong><small>{manager ? "Manager" : "Employee"}</small></div>
          <form action={signOut}>
            <button type="submit" className="sign-out" aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
          </form>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <div><span>Performance</span><span aria-hidden="true">/</span><strong>{section}</strong></div>
          <span className="workspace-role">{manager ? "Manager workspace" : "Employee workspace"}</span>
        </header>
        <main id="main" className="content">{children}</main>
      </div>
    </div>
  );
}

export function LoadingState() {
  return <main className="loading-state" aria-busy="true"><Brand /><p>Loading workspace…</p></main>;
}
