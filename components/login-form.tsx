"use client";

import { ArrowRight, BriefcaseBusiness, ChevronDown, UserRound } from "lucide-react";
import { useActionState, useState } from "react";
import { signIn } from "@/app/actions";
import { employees, manager } from "@/lib/demo-accounts";

export function LoginForm({ protectedDemo }: { protectedDemo: boolean }) {
  const [role, setRole] = useState<"manager" | "employee">("manager");
  const [error, action, pending] = useActionState(signIn, "");

  return (
    <form action={action} className="login-form">
      <fieldset className="login-roles" disabled={pending}>
        <legend className="field-label">Sign in as</legend>
        <div className="role-options">
          <label className="role-option">
            <input type="radio" name="role" value="manager" checked={role === "manager"} onChange={() => setRole("manager")} />
            <BriefcaseBusiness size={18} aria-hidden="true" /><span>Manager</span>
          </label>
          <label className="role-option">
            <input type="radio" name="role" value="employee" checked={role === "employee"} onChange={() => setRole("employee")} />
            <UserRound size={18} aria-hidden="true" /><span>Employee</span>
          </label>
        </div>
      </fieldset>
      <div>
        <label className="field-label" htmlFor={role === "manager" ? "manager-account" : "employee-account"}>Demo account</label>
        <div className="select-wrap">
          {role === "manager" ? (
            <select id="manager-account" name="managerId" defaultValue={manager.id} disabled={pending}>
              <option value={manager.id}>{manager.name}</option>
            </select>
          ) : (
            <select id="employee-account" name="employeeId" defaultValue={employees[0].id} disabled={pending}>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          )}
          <ChevronDown size={16} aria-hidden="true" />
        </div>
      </div>
      {protectedDemo && (
        <div><label className="field-label" htmlFor="code">Access code</label>
          <input className="field" id="code" name="code" type="password" placeholder="Enter testing " required autoComplete="current-password" />
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary login-submit" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Continue to workspace"}<ArrowRight size={18} aria-hidden="true" />
      </button>
    </form>
  );
}
