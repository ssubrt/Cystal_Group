"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { saveReviewDraft } from "@/app/actions";
import type { DraftFields, SavedDraft } from "@/lib/review";

const emptyFields: DraftFields = { outputQuality: null, attendance: null, teamwork: null, comment: "", nextStep: "" };

export function useReviewDraft(employeeId: string, month: string, initial: SavedDraft | null, paused: boolean) {
  const [fields, setFields] = useState<DraftFields>(() => initial ? {
    outputQuality: initial.outputQuality, attendance: initial.attendance, teamwork: initial.teamwork,
    comment: initial.comment, nextStep: initial.nextStep,
  } : emptyFields);
  const [saved, setSaved] = useState(() => ({ fields, revision: initial?.revision ?? 0 }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dirty = Object.entries(fields).some(([name, value]) => value !== saved.fields[name as keyof DraftFields]);

  const save = useCallback(async () => {
    setSaving(true);
    setError("");
    const form = new FormData();
    form.set("employeeId", employeeId);
    form.set("month", month);
    form.set("revision", String(saved.revision));
    for (const [name, value] of Object.entries(fields)) {
      if (value !== null) form.set(name, String(value));
    }
    try {
      const result = await saveReviewDraft(form);
      if ("error" in result) setError(result.error);
      else setSaved({ fields, revision: result.revision });
    } catch {
      setError("The draft could not be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }, [employeeId, month, fields, saved.revision]);

  useEffect(() => {
    if (!dirty || saving || error || paused) return;
    const timer = window.setTimeout(save, 700);
    return () => window.clearTimeout(timer);
  }, [dirty, saving, error, paused, save]);

  function update<Key extends keyof DraftFields>(name: Key, value: DraftFields[Key]) {
    setFields((previous) => ({ ...previous, [name]: value }));
    setError("");
  }

  return { fields, dirty, saving, error, update, save, revision: saved.revision };
}

export function useUnsavedDraftWarning(active: boolean, form: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    if (!active) return;
    const confirmLeave = () => window.confirm("This review has unsaved changes. Leave anyway?");
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const destination = new URL(link.href);
      if (destination.origin !== location.origin || (destination.pathname === location.pathname && destination.search === location.search)) return;
      if (!confirmLeave()) event.preventDefault();
    };
    const submit = (event: SubmitEvent) => {
      if (event.target !== form.current && !confirmLeave()) event.preventDefault();
    };
    const navigate = (event: Event) => {
      if (event.cancelable && "navigationType" in event && event.navigationType === "traverse" && !confirmLeave()) event.preventDefault();
    };

    const navigation = "navigation" in window ? window.navigation as EventTarget : null;
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    navigation?.addEventListener("navigate", navigate);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
      navigation?.removeEventListener("navigate", navigate);
    };
  }, [active, form]);
}
