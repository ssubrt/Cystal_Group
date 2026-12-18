import { Activity, CalendarDays, ClipboardList } from "lucide-react";
import { Suspense } from "react";
import { AcknowledgeReview } from "@/components/acknowledge-review";
import { ReviewDetails } from "@/components/review-details";
import { LoadingState, Workspace } from "@/components/workspace";
import { getEmployeeReviews } from "@/lib/review-data";
import { average, formatMonth, formatPublished } from "@/lib/review";
import { requireRole } from "@/lib/session";

export const metadata = { title: "My check-ins" };

async function EmployeeDashboard() {
  const user = await requireRole("EMPLOYEE");
  const reviews = await getEmployeeReviews(user.id);
  const [latest] = reviews;
  const trend = reviews.slice(0, 6).reverse();

  return (
    <Workspace user={user} section="My check-ins">
      <div className="page-heading">
        <div><h1>My check-ins</h1><p className="page-description">See your monthly scores and feedback from your manager.</p></div>
      </div>
      {latest ? (
        <div className="employee-layout">
          <section aria-labelledby="timeline-heading">
            <h2 className="timeline-title" id="timeline-heading">Review timeline</h2>
            <ol className="timeline">
              {reviews.map((review, index) => (
                <li key={review.id}>
                  <span className="timeline-pin"><CalendarDays size={15} aria-hidden="true" /></span>
                  <article className="panel timeline-review">
                    <header>
                      <div><h3>{formatMonth(review.month)}</h3><p>{review.managerName} · {formatPublished(review.publishedAt)}</p></div>
                      {index === 0 && <span className="status status-published">Latest review</span>}
                    </header>
                    <ReviewDetails review={review} />
                    {!review.acknowledgedAt && (index === 0 ? (
                      <AcknowledgeReview reviewId={review.id} hasNextStep={Boolean(review.nextStep)} />
                    ) : (
                      <details className="historical-follow-up"><summary>Review acknowledgment</summary>
                        <AcknowledgeReview reviewId={review.id} hasNextStep={Boolean(review.nextStep)} />
                      </details>
                    ))}
                  </article>
                </li>
              ))}
            </ol>
          </section>
          <aside className="panel trend-panel" aria-labelledby="trend-heading">
            <span className="stat-icon blue"><Activity size={20} aria-hidden="true" /></span>
            <h2 id="trend-heading">Score trend</h2>
            <p>Average score across your last {trend.length} {trend.length === 1 ? "review" : "reviews"}.</p>
            <ul className="trend-chart">
              {trend.map((review) => {
                const score = average(review);
                return (
                  <li key={review.id} aria-label={`${formatMonth(review.month)}, ${score.toFixed(1)} out of 5`}>
                    <strong aria-hidden="true">{score.toFixed(1)}</strong>
                    <div className="trend-track" aria-hidden="true"><span style={{ height: `${score / 5 * 100}%` }} /></div>
                    <span aria-hidden="true">{formatMonth(review.month, true)}</span>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      ) : <div className="panel empty-state"><ClipboardList size={27} aria-hidden="true" /><h2>No reviews yet</h2><p>Your scores and feedback will appear here after your manager publishes a review.</p></div>}
    </Workspace>
  );
}

export default function Page() {
  return <Suspense fallback={<LoadingState />}><EmployeeDashboard /></Suspense>;
}
