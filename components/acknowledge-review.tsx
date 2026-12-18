"use client";

import { Check } from "lucide-react";
import { useActionState, useState } from "react";
import { acknowledgeReview } from "@/app/actions";
import { nextStepLimit } from "@/lib/review";

export function AcknowledgeReview({ reviewId, hasNextStep }: { reviewId: string; hasNextStep: boolean }) {
  const [error, action, pending] = useActionState(acknowledgeReview.bind(null, reviewId), "");
  const [nextStep, setNextStep] = useState("");
  return (
    <form className="acknowledge-form" action={action}>
      {hasNextStep ? <p>Confirm that you’ve read the review and agree to the proposed next step.</p> : (
        <label>My next step
          <textarea className="field" name="nextStep" rows={2} maxLength={nextStepLimit} required value={nextStep}
            onChange={(event) => setNextStep(event.target.value)} placeholder="What will you focus on before your next check-in?" />
        </label>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-secondary" type="submit" disabled={pending}>
        <Check size={16} aria-hidden="true" />{pending ? "Saving…" : "Acknowledge review"}
      </button>
    </form>
  );
}
