import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Check } from "lucide-react";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { ReviewDetails } from "@/components/review-details";
import { ReviewForm } from "@/components/review-form";
import { LoadingState, Workspace } from "@/components/workspace";
import { findUser, getPublishedReview, getReviewDraft } from "@/lib/review-data";
import { currentMonth, formatMonth, formatPublished, validMonth } from "@/lib/review";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Monthly review" };

async function ReviewPage({ params, searchParams }: PageProps<"/manager/reviews/[employeeId]">) {
  const [user, { employeeId }, query] = await Promise.all([requireRole("MANAGER"), params, searchParams]);
  const month = validMonth(query.month) ? query.month : currentMonth();
  const [person, review, draft] = await Promise.all([
    findUser(employeeId, "EMPLOYEE"), getPublishedReview(employeeId, month), getReviewDraft(user.id, employeeId, month),
  ]);
  if (!person) notFound();

  return (
    <Workspace user={user} section="Monthly review">
      <Link className="back-link" href={`/manager?month=${month}`}><ArrowLeft size={17} aria-hidden="true" /> Team reviews</Link>
      <div className="page-heading">
        <div><h1>{review ? "Published review" : "Write a review"}</h1><p className="page-description">{formatMonth(month)} performance check-in</p></div>
        {review && <span className="status status-published"><Check size={14} aria-hidden="true" />Published</span>}
      </div>
      <div className="panel review-person">
        <div className="person"><Avatar name={person.name} /><div><strong>{person.name}</strong><small>{person.title} · {person.department}</small></div></div>
        <span><CalendarDays size={17} aria-hidden="true" />{formatMonth(month)}</span>
      </div>
      {review ? (
        <article className="panel published-review">
          <header><h2>{formatMonth(month)}</h2><p>Published by {review.managerName} · {formatPublished(review.publishedAt)}</p></header>
          <ReviewDetails review={review} />
          {!review.acknowledgedAt && <p className="acknowledgment"><span className="status status-pending">Awaiting acknowledgment</span></p>}
        </article>
      ) : <ReviewForm key={`${person.id}-${month}`} employeeId={person.id} month={month}
        coachEnabled={Boolean(process.env.GEMINI_API_KEY)} initialDraft={draft} />}
    </Workspace>
  );
}

export default function Page(props: PageProps<"/manager/reviews/[employeeId]">) {
  return <Suspense fallback={<LoadingState />}><ReviewPage {...props} /></Suspense>;
}
