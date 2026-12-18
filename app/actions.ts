"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, withTransaction } from "@/lib/db";
import { employees, manager } from "@/lib/demo-accounts";
import { coachFeedback, type Feedback } from "@/lib/gemini";
import { commentLimit, nextStepLimit, readScores, validMonth } from "@/lib/review";
import { findUser } from "@/lib/review-data";
import { insertReview, isPublished, lockReviewEmployee, readDraft, upsertDraft } from "@/lib/review-writes";
import { dashboardFor, endSession, getUser, secureEqual, startSession } from "@/lib/session";

export async function signIn(_previous: string, form: FormData) {
  const role = form.get("role");
  const id = role === "manager" ? manager.id : form.get("employeeId");
  if (role !== "manager" && (role !== "employee" || !employees.some((employee) => employee.id === id))) {
    return "Choose a demo account to continue.";
  }
  const requiredCode = process.env.DEMO_ACCESS_CODE;
  const code = form.get("code");
  if (requiredCode && (typeof code !== "string" || !secureEqual(code, requiredCode))) {
    return "Enter the correct demo access code.";
  }
  if (!process.env.DATABASE_URL || (process.env.SESSION_SECRET?.length ?? 0) < 32) {
    return "The workspace needs a database and session secret. See the setup instructions.";
  }

  let destination: string;
  let stage = "account lookup";
  try {
    const account = await findUser(String(id));
    if (!account) return "This demo account is unavailable. Run the database seed first.";
    stage = "session creation";
    await startSession(account.id);
    destination = dashboardFor(account.role);
  } catch (error) {
    const code = error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : undefined;
    console.error("Demo sign-in failed", { stage, name: error instanceof Error ? error.name : "unknown", code });
    return "The workspace is temporarily unavailable. Try again in a moment.";
  }
  redirect(destination);
}

export async function signOut() {
  await endSession();
  redirect("/");
}

function draftRevision(form: FormData) {
  const value = form.get("revision");
  return typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : null;
}

const draftConflict = "A newer draft was saved in another tab. Reopen this review to recover it.";
const duplicateReview = "A review already exists for this employee and month. Return to Team reviews to open it.";

export async function saveReviewDraft(form: FormData): Promise<{ revision: number } | { error: string }> {
  const user = await getUser();
  if (user?.role !== "MANAGER") return { error: "Sign in as a manager to save a draft." };

  const employeeId = form.get("employeeId");
  const month = form.get("month");
  const comment = form.get("comment");
  const nextStep = form.get("nextStep");
  const revision = draftRevision(form);
  const scores = ["outputQuality", "attendance", "teamwork"].map((name) => form.get(name));
  if (typeof employeeId !== "string" || !validMonth(month) || revision === null ||
    typeof comment !== "string" || comment.length > commentLimit ||
    typeof nextStep !== "string" || nextStep.length > nextStepLimit ||
    !scores.every((score) => score === null || (typeof score === "string" && /^[1-5]$/.test(score)))) {
    return { error: "Check the scores and text fields before saving the draft." };
  }

  const key: [string, string] = [employeeId, `${month}-01`];
  const draftKey: [string, string, string] = [...key, user.id];
  const data = {
    outputQuality: scores[0] === null ? null : Number(scores[0]),
    attendance: scores[1] === null ? null : Number(scores[1]),
    teamwork: scores[2] === null ? null : Number(scores[2]),
    comment, nextStep, revision: revision + 1,
  };
  try {
    const result = await withTransaction(db(), async (client) => {
      if (!await lockReviewEmployee(client, employeeId)) return { error: "This employee is unavailable." };
      if (await isPublished(client, key)) return { error: duplicateReview };
      const existing = await readDraft(client, draftKey);
      if (existing && Object.entries(data).every(([name, value]) => existing[name as keyof typeof data] === value)) {
        return { revision: existing.revision };
      }
      if ((existing?.revision ?? 0) !== revision) return { error: draftConflict };
      await upsertDraft(client, draftKey, data);
      return { revision: data.revision };
    });
    if ("revision" in result) revalidatePath(`/manager/reviews/${employeeId}`);
    return result;
  } catch (error) {
    console.error("Draft save failed", error instanceof Error ? error.name : "unknown");
    return { error: "The draft could not be saved. Try again before leaving." };
  }
}

export async function publishReview(_previous: string, form: FormData) {
  const user = await getUser();
  if (user?.role !== "MANAGER") return "Sign in as a manager to publish reviews.";

  const employeeId = form.get("employeeId");
  const month = form.get("month");
  const comment = form.get("comment");
  const nextStep = form.get("nextStep");
  const scores = readScores(form);
  if (typeof employeeId !== "string" || !validMonth(month)) return "Choose a valid employee and review month.";
  if (!scores) return "Choose a score from 1 to 5 for all three dimensions.";
  if (typeof comment !== "string" || !comment.trim() || comment.length > commentLimit) {
    return `Write a comment of 1 to ${commentLimit} characters.`;
  }
  if (nextStep !== null && (typeof nextStep !== "string" || nextStep.length > nextStepLimit)) {
    return `Keep the next step within ${nextStepLimit} characters.`;
  }

  try {
    const key: [string, string] = [employeeId, `${month}-01`];
    const draftKey: [string, string, string] = [...key, user.id];
    const result = await withTransaction(db(), async (client) => {
      if (!await lockReviewEmployee(client, employeeId)) return "This employee is unavailable.";
      if (await isPublished(client, key)) return duplicateReview;
      const draft = await readDraft(client, draftKey);
      if ((draft?.revision ?? 0) !== (draftRevision(form) ?? 0)) return draftConflict;
      await insertReview(client, draftKey, { ...scores, comment: comment.trim(), nextStep: nextStep?.trim() ?? "" });
    });
    if (result) return result;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      return duplicateReview;
    }
    console.error("Review publishing failed", error instanceof Error ? error.name : "unknown");
    return "The review could not be saved. Your draft is still here. Please try again.";
  }
  revalidatePath("/employee");
  revalidatePath("/manager");
  revalidatePath(`/manager/reviews/${employeeId}`);
  redirect(`/manager?month=${month}&published=${encodeURIComponent(employeeId)}`);
}

export async function acknowledgeReview(reviewId: string, _previous: string, form: FormData) {
  const user = await getUser();
  if (user?.role !== "EMPLOYEE") return "Sign in as an employee to acknowledge a review.";

  try {
    const { rows: [review] } = await db().query<{ nextStep: string | null; acknowledgedAt: Date | null }>(`
      SELECT "nextStep", "acknowledgedAt" FROM public."Review" WHERE "id" = $1 AND "employeeId" = $2
    `, [reviewId, user.id]);
    if (!review) return "This review is unavailable.";
    if (review.acknowledgedAt) return "";
    const nextStep = review.nextStep ?? form.get("nextStep");
    if (typeof nextStep !== "string" || !nextStep.trim() || nextStep.length > nextStepLimit) {
      return `Enter a next step of 1 to ${nextStepLimit} characters.`;
    }

    await db().query(`
      UPDATE public."Review" SET "nextStep" = $3, "acknowledgedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
      WHERE "id" = $1 AND "employeeId" = $2 AND "acknowledgedAt" IS NULL
    `, [reviewId, user.id, nextStep.trim()]);
  } catch (error) {
    console.error("Review acknowledgment failed", error instanceof Error ? error.name : "unknown");
    return "Your acknowledgment could not be saved. Please try again.";
  }

  revalidatePath("/employee");
  revalidatePath(`/manager/reviews/${user.id}`);
  return "";
}

export async function requestFeedback(form: FormData): Promise<{ feedback: Feedback } | { error: string }> {
  const user = await getUser();
  if (user?.role !== "MANAGER") return { error: "Sign in as a manager to use the feedback coach." };
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { error: "Add GEMINI_API_KEY to enable the feedback coach." };

  const comment = form.get("comment");
  const scores = readScores(form);
  if (!scores || typeof comment !== "string" || comment.trim().length < 20 || comment.length > commentLimit) {
    return { error: "Enter all three scores and at least 20 characters of feedback." };
  }

  try {
    const day = new Date().toISOString().slice(0, 10);
    const { rows: slots } = await db().query<{ count: number }>(`
      INSERT INTO public."AiUsage" ("day", "count") VALUES ($1::date, 1)
      ON CONFLICT ("day") DO UPDATE SET "count" = "AiUsage"."count" + 1
      WHERE "AiUsage"."count" < 30
      RETURNING "count"
    `, [day]);
    if (!slots.length) return { error: "The feedback coach reached its daily demo limit. Try again tomorrow." };
    return { feedback: await coachFeedback(key, comment.trim(), scores) };
  } catch (error) {
    console.error("Feedback coach request failed", error instanceof Error ? error.name : "unknown");
    return { error: "The feedback coach is temporarily unavailable. You can still publish your review." };
  }
}
