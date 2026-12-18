"use client";

import { ArrowRight, BriefcaseBusiness, ChevronDown, Eye, EyeOff, KeyRound, UserRound } from "lucide-react";
import { useActionState, useState } from "react";
import { signIn } from "@/app/actions";
import { employees, manager } from "@/lib/demo-accounts";

export function LoginForm({ protectedDemo, publicAccessCode }: { protectedDemo: boolean; publicAccessCode?: string }) {
  const [role, setRole] = useState<"manager" | "employee">("manager");
  const [codeVisible, setCodeVisible] = useState(false);
  const [error, action, pending] = useActionState(signIn, "");
  const VisibilityIcon = codeVisible ? EyeOff : Eye;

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
        <div>
          <label className="field-label" htmlFor="code">Access code</label>
          <div className="login-code-field">
            <input
              className="field" id="code" name="code" type={codeVisible ? "text" : "password"} required
              autoComplete="current-password" autoCapitalize="none" spellCheck={false}
              placeholder={publicAccessCode ? `Enter ${publicAccessCode}` : "Enter access code"}
              aria-describedby={publicAccessCode ? "demo-code-hint" : undefined}
            />
            <button
              className="login-code-toggle" type="button" aria-controls="code"
              aria-label={codeVisible ? "Hide code" : "Show code"}
              onClick={() => setCodeVisible((visible) => !visible)}
            >
              <VisibilityIcon size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="login-actions">
        <button className="button button-primary login-submit" type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Continue to workspace"}<ArrowRight size={18} aria-hidden="true" />
        </button>
        {publicAccessCode && (
          <p className="login-code-hint" id="demo-code-hint">
            <KeyRound size={15} aria-hidden="true" />
            <span>Access code: <code>{publicAccessCode}</code></span>
          </p>
        )}
      </div>
    </form>
  );
}
