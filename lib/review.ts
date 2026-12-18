export const dimensions = [
  { key: "outputQuality", label: "Output quality", hint: "Accuracy, consistency and care in delivered work.", examples: [
    "Repeated label errors required orders to be reworked.", "Usually checks labels with reminders from the shift lead.",
    "Checks each manifest against its labels before release.", "Finds and corrects mismatches before orders reach dispatch.",
    "Improves the checklist and shows the team how to prevent repeat errors.",
  ] },
  { key: "attendance", label: "Attendance", hint: "Punctuality and reliability across scheduled shifts.", examples: [
    "Frequently misses scheduled handovers without notice.", "Arrives late to some scheduled handovers and needs reminders to notify the team.",
    "Starts scheduled shifts on time and follows the notice procedure.", "Flags scheduling conflicts early and confirms handover coverage.",
    "Consistently plans reliable handovers and helps prevent gaps when shifts change.",
  ] },
  { key: "teamwork", label: "Teamwork", hint: "Communication, collaboration and support for colleagues.", examples: [
    "Leaves handover tasks undocumented, so colleagues repeat work.", "Shares handover updates when colleagues ask for them.",
    "Shares clear shift updates and follows through on agreed tasks.", "Proactively helps colleagues resolve cross-shift issues.",
    "Improves a handover routine with both shifts and helps colleagues adopt it.",
  ] },
] as const;

export const ratingLabels = ["Needs improvement", "Developing", "Meets expectations", "Strong", "Excellent"];
export const commentLimit = 1500;
export const nextStepLimit = 500;
export const firstReviewMonth = "2000-01";
export type Scores = Record<(typeof dimensions)[number]["key"], number>;
export type DraftFields = {
  [Key in keyof Scores]: number | null;
} & { comment: string; nextStep: string };
export type SavedDraft = DraftFields & { revision: number };

const monthKey = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
});

export function currentMonth() {
  return monthKey.format(new Date());
}

export function validMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) &&
    value >= firstReviewMonth && value <= currentMonth();
}

export function monthDate(month: string) {
  return new Date(`${month}-01T00:00:00.000Z`);
}

export function shiftMonth(month: string, offset: number) {
  const date = monthDate(month);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

export function formatMonth(month: string | Date, short = false) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC", month: short ? "short" : "long", year: short ? undefined : "numeric",
  }).format(typeof month === "string" ? monthDate(month) : month);
}

export function formatPublished(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric",
  }).format(date);
}

export function average(scores: Scores) {
  return (scores.outputQuality + scores.attendance + scores.teamwork) / dimensions.length;
}

export function readScores(form: FormData): Scores | null {
  const scores = dimensions.map(({ key }) => form.get(key));
  if (!scores.every((score) => typeof score === "string" && /^[1-5]$/.test(score))) return null;
  return { outputQuality: Number(scores[0]), attendance: Number(scores[1]), teamwork: Number(scores[2]) };
}
