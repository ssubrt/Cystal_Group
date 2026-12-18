import { dimensions, formatPublished, ratingLabels, type Scores } from "@/lib/review";

export function ReviewDetails({ review }: { review: Scores & { comment: string; nextStep: string | null; acknowledgedAt: Date | null } }) {
  return (
    <>
      <dl className="score-grid">
        {dimensions.map(({ key, label }) => (
          <div key={key}><dt>{label}</dt><dd><strong>{review[key]}</strong><span> / 5</span><small>{ratingLabels[review[key] - 1]}</small></dd></div>
        ))}
      </dl>
      <div className="review-comment"><h3>Manager feedback</h3><p>{review.comment}</p></div>
      {review.nextStep && <div className="review-comment review-follow-up">
        <h3>{review.acknowledgedAt ? "Agreed next step" : "Proposed next step"}</h3><p>{review.nextStep}</p>
      </div>}
      {review.acknowledgedAt && <p className="acknowledgment"><span className="status status-published">Acknowledged</span>
        <span>{formatPublished(review.acknowledgedAt)}</span></p>}
    </>
  );
}
