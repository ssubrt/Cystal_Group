"use client";

import Link from "next/link";
import { ArrowRight, Check, Info, Sparkles } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { publishReview, requestFeedback } from "@/app/actions";
import type { Feedback } from "@/lib/gemini";
import { commentLimit, dimensions, nextStepLimit, ratingLabels, type SavedDraft } from "@/lib/review";
import { useReviewDraft, useUnsavedDraftWarning } from "./use-review-draft";

export function ReviewForm({ employeeId, month, coachEnabled, initialDraft }: {
  employeeId: string; month: string; coachEnabled: boolean; initialDraft: SavedDraft | null;
}) {
  const [publishError, publish, publishing] = useActionState(publishReview, "");
  const [coaching, setCoaching] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [coachError, setCoachError] = useState("");
  const [applied, setApplied] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const commentField = useRef<HTMLTextAreaElement>(null);
  const draft = useReviewDraft(employeeId, month, initialDraft, coaching || publishing);
  useUnsavedDraftWarning(draft.dirty && !publishing, form);

  function clearCoach() {
    setFeedback(null);
    setCoachError("");
    setApplied(false);
  }

  async function checkDraft() {
    if (!form.current || coaching || publishing) return;
    const input = new FormData(form.current);
    clearCoach();
    setCoaching(true);
    try {
      const result = await requestFeedback(input);
      if ("error" in result) setCoachError(result.error);
      else setFeedback(result.feedback);
    } catch {
      setCoachError("The feedback coach could not be reached. Try again in a moment.");
    } finally {
      setCoaching(false);
    }
  }

  function applyRewrite(rewrite: string) {
    draft.update("comment", rewrite);
    setApplied(true);
    commentField.current?.focus();
  }

  return (
    <form ref={form} action={publish} className="review-layout" onChange={clearCoach}>
      <input type="hidden" name="employeeId" value={employeeId} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="revision" value={draft.revision} />
      <div className="panel editor-panel">
        <div className="editor-header">
          <h2>Performance scores</h2><p>Rate each dimension from 1 (needs improvement) to 5 (excellent).</p>
          <details className="rating-guide">
            <summary>Scoring examples</summary>
            {dimensions.map(({ key, label, examples }) => (
              <div key={key}><h3>{label}</h3><ol>{examples.map((example, index) => (
                <li key={example}><strong>{ratingLabels[index]}.</strong> {example}</li>
              ))}</ol></div>
            ))}
          </details>
        </div>
        <fieldset className="editor-fields" disabled={coaching || publishing}>
          <legend className="sr-only">Performance scores and feedback</legend>
          {dimensions.map(({ key, label, hint }) => (
            <fieldset key={key} className="rating-row">
              <legend>{label}</legend>
              <div className="rating-content">
                <p id={`${key}-hint`}>{hint}</p>
                <div className="ratings" aria-describedby={`${key}-hint`}>
                  {ratingLabels.map((rating, index) => (
                    <label key={rating} title={rating}>
                      <input type="radio" name={key} value={index + 1} required aria-label={`${index + 1} — ${rating}`}
                        checked={draft.fields[key] === index + 1} onChange={() => draft.update(key, index + 1)} />
                      <span>{index + 1}</span>
                    </label>
                  ))}
                </div>
              </div>
            </fieldset>
          ))}
          <div className="form-comment">
            <label htmlFor="comment">Written feedback</label>
            <p id="comment-hint">Describe what you observed and include one practical next step.</p>
            <textarea id="comment" name="comment" ref={commentField} value={draft.fields.comment} onChange={(event) => draft.update("comment", event.target.value)}
              aria-describedby="comment-hint" minLength={1} maxLength={commentLimit} required rows={5}
              placeholder="What went well this month? What should the employee focus on next?" />
            <span className="char-count">{draft.fields.comment.length} / {commentLimit}</span>
          </div>
          <div className="form-comment next-step-field">
            <label htmlFor="next-step">Proposed next step <span className="optional-label">Optional</span></label>
            <p id="next-step-hint">Give the employee a specific action to confirm when they acknowledge the review.</p>
            <textarea id="next-step" name="nextStep" value={draft.fields.nextStep} onChange={(event) => draft.update("nextStep", event.target.value)}
              aria-describedby="next-step-hint" maxLength={nextStepLimit} rows={2} placeholder="Log label discrepancies at each shift handover next month." />
          </div>
        </fieldset>
        {publishError && <p className="form-error" role="alert">{publishError}</p>}
        {draft.error && draft.error !== publishError && <p className="form-error" role="alert">{draft.error}</p>}
        <div className="editor-footer">
          <span className="draft-status" role="status">{draft.saving ? "Saving draft…" : draft.dirty ? "Unsaved changes" : draft.revision ? "Draft saved" : "Drafts save as you type"}</span>
          {draft.error && draft.dirty && <button type="button" className="button button-secondary" onClick={draft.save} disabled={publishing || coaching}>Retry save</button>}
          <Link className="button button-secondary" href={`/manager?month=${month}`}>Back to team</Link>
          <button type="submit" className="button button-primary" disabled={coaching || publishing || draft.saving}>
            {publishing ? "Publishing…" : "Publish review"}<ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      <aside className="review-aside">
        <section className="panel coach-panel" aria-labelledby="coach-title">
          <span className="stat-icon blue"><Sparkles size={21} aria-hidden="true" /></span>
          <h2 id="coach-title">Feedback coach</h2>
          <p>Use Gemini to spot vague feedback and find a clearer next step before you publish.</p>
          {coachEnabled ? (
            <>
              <p className="coach-data">Gemini receives the three scores and the text you enter. Leave names and personal details out of the draft.</p>
              <button type="button" className="button button-secondary" disabled={coaching || publishing} onClick={checkDraft}>
                <Sparkles size={16} aria-hidden="true" />{coaching ? "Checking draft…" : "Check my draft"}
              </button>
            </>
          ) : <p className="coach-data">Gemini is currently unavailable in this workspace.</p>}
          {coachError && <p className="form-error" role="alert">{coachError}</p>}
          {feedback && (
            <div className="coach-response" aria-live="polite">
              <h3>What to clarify</h3><p>{feedback.observation}</p>
              <h3>Question to consider</h3><p>{feedback.nextStep}</p>
              {feedback.rewrite && feedback.rewrite.length <= commentLimit && (
                <>
                  <h3>Suggested wording</h3><p>{feedback.rewrite}</p>
                  <button type="button" className="button button-secondary" disabled={applied || publishing} onClick={() => applyRewrite(feedback.rewrite)}>
                    {applied && <Check size={16} aria-hidden="true" />}{applied ? "Added to draft" : "Use wording"}
                  </button>
                </>
              )}
            </div>
          )}
        </section>
        <p className="publishing-note"><Info size={17} aria-hidden="true" />Employees can read their scores and your comment as soon as you publish.</p>
      </aside>
    </form>
  );
}
