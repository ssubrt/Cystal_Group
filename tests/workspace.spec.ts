import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../lib/db";
import { employees, manager } from "../lib/demo-accounts";
import { formatMonth, shiftMonth } from "../lib/review";

const [employee, colleague] = employees;
const accessCode = process.env.TEST_DEMO_ACCESS_CODE ?? "";

async function signIn(page: Page, employeeId?: string) {
  await page.goto("/");
  if (employeeId) {
    await page.getByRole("group", { name: "Sign in as" }).getByText("Employee", { exact: true }).click();
    await page.getByLabel("Demo account").selectOption(employeeId);
  }
  await page.getByLabel("Access code").fill(accessCode);
  await page.getByRole("button", { name: "Continue to workspace" }).click();
  await expect(page).toHaveURL(employeeId ? /\/employee$/ : /\/manager$/);
}

test("rejects the wrong access code and keeps the manager workspace private", async ({ page }) => {
  await page.goto("/manager");
  await expect(page).toHaveURL(/\/$/);
  const code = page.getByLabel("Access code");
  await expect(code).toHaveAttribute("placeholder", /\S/);
  await code.fill("wrong-code");
  await page.getByRole("button", { name: "Continue to workspace" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enter the correct demo access code." })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("signs the manager in and clears access on sign-out", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Team reviews", exact: true })).toBeVisible();
  await expect(page.getByText(manager.name, { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Monthly check-ins" })).toBeVisible();
  await page.goto("/manager");
  await expect(page).toHaveURL(/\/$/);
});

test("signs in as an employee and redirects manager-only routes", async ({ page }) => {
  await signIn(page, employee.id);
  await expect(page.getByRole("heading", { name: "Review timeline" })).toBeVisible();
  expect((await page.request.get("/manager/export?month=2023-04")).status()).toBe(403);
  await page.goto(`/manager/reviews/${colleague.id}`);
  await expect(page).toHaveURL(/\/employee$/);
  await expect(page.getByRole("heading", { name: "My check-ins" })).toBeVisible();
});

test("filters the team and shows a loading state when changing months", async ({ page }) => {
  await signIn(page);
  const team = page.getByRole("region", { name: "Team members" });
  const search = team.getByRole("searchbox", { name: "Search team members" });
  await team.getByRole("combobox", { name: "Review status" }).selectOption("pending");
  await search.fill(employee.name);
  await expect(team.getByRole("link", { name: `Write review for ${employee.name}` })).toBeVisible();
  await search.fill("nonexistent employee");
  await expect(team.getByRole("heading", { name: "No matching employees" })).toBeVisible();

  const previous = page.getByRole("link", { name: "Previous month" });
  const previousMonth = (await previous.getAttribute("href"))?.split("=")[1];
  expect(previousMonth).toBeTruthy();
  const navigation = Promise.withResolvers<void>();
  await page.route((url) => url.pathname === "/manager" && url.searchParams.get("month") === previousMonth, async (route) => {
    await navigation.promise;
    await route.continue();
  });
  try {
    await previous.click();
    await expect(page.getByRole("status").filter({ hasText: "Loading monthly reviews" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Team reviews", exact: true })).toBeVisible();
  } finally {
    navigation.resolve();
  }
  await expect(page).toHaveURL((url) => url.searchParams.get("month") === previousMonth);
  await expect(team.getByRole("link", { name: `View review for ${employee.name}` })).toBeVisible();
});

test("jumps to a month, shows overdue reviews and exports completion data", async ({ page }) => {
  await signIn(page);
  await page.getByLabel(/Choose month and year/).click();
  await page.getByRole("combobox", { name: "Year", exact: true }).selectOption("2023");
  await page.getByRole("combobox", { name: "Month", exact: true }).selectOption("04");
  await page.getByRole("button", { name: "View month" }).click();
  await expect(page).toHaveURL(/month=2023-04/);
  await expect(page.getByRole("heading", { name: /overdue reviews/ })).toBeVisible();
  await page.getByRole("link", { name: "See pending reviews" }).click();
  await expect(page.getByRole("combobox", { name: "Review status" })).toHaveValue("pending");
  await expect(page.getByRole("heading", { name: "Completion by department" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Compare review cycles" })).toBeVisible();

  const csv = await page.getByRole("link", { name: "Download monthly CSV" }).getAttribute("href");
  const response = await page.request.get(csv!);
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-disposition"]).toContain("crystal-reviews-2023-04.csv");
  expect(await response.text()).toContain(`"2023-04","${employee.name}","${employee.department}","${employee.title}","Pending"`);
});

test("recovers a draft, publishes it once and records the employee acknowledgment", async ({ page, context }, testInfo) => {
  const month = shiftMonth("2024-01", testInfo.parallelIndex);
  const feedback = `Browser test for ${month}: you checked the dispatch labels and documented the discrepancy before loading.`;
  const nextStep = "Confirm the label count at each shift handover next month.";
  const draftKey = [employee.id, manager.id, `${month}-01`];
  const key = [...draftKey, feedback];
  const draftWhere = '"employeeId" = $1 AND "managerId" = $2 AND "month" = $3::date';
  const reviewWhere = `${draftWhere} AND "comment" = $4`;
  const database = createDb(process.env.TEST_DATABASE_URL!, 15_000);
  const matchingReviews = async () => (await database.query<{ acknowledgedAt: Date | null }>(
    `SELECT "acknowledgedAt" FROM public."Review" WHERE ${reviewWhere}`, key,
  )).rows;

  try {
    await database.query(`DELETE FROM public."Review" WHERE ${reviewWhere}`, key);
    await database.query(`DELETE FROM public."ReviewDraft" WHERE ${draftWhere}`, draftKey);
    await signIn(page);
    const editor = `/manager/reviews/${employee.id}?month=${month}`;
    await page.goto(editor);
    const staleEditor = await context.newPage();
    await staleEditor.goto(editor);
    await expect(staleEditor.getByRole("heading", { name: "Write a review" })).toBeVisible();

    async function fillReview(editorPage: Page) {
      for (const [dimension, score] of [["Output quality", 4], ["Attendance", 5], ["Teamwork", 3]] as const) {
        await editorPage.getByRole("group", { name: dimension, exact: true })
          .getByRole("radio", { name: new RegExp(`^${score} —`) }).press("Space");
      }
      await editorPage.getByLabel("Written feedback").fill(feedback);
      await editorPage.getByLabel(/Proposed next step/).fill(nextStep);
    }

    await page.getByText("Scoring examples", { exact: true }).click();
    await expect(page.getByText(/Repeated label errors required orders/)).toBeVisible();
    const save = Promise.withResolvers<void>();
    await page.route((url) => url.pathname === `/manager/reviews/${employee.id}`, async (route) => {
      if (route.request().method() === "POST") await save.promise;
      await route.continue();
    });
    try {
      await fillReview(page);
      const dialog = page.waitForEvent("dialog");
      const back = page.getByRole("link", { name: "Back to team" }).click();
      const prompt = await dialog;
      expect(prompt.message()).toContain("unsaved changes");
      await prompt.dismiss();
      await back;
      await expect(page.getByRole("heading", { name: "Write a review" })).toBeVisible();
    } finally {
      save.resolve();
    }
    await expect(page.getByRole("status").filter({ hasText: /^Draft saved$/ })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Written feedback")).toHaveValue(feedback);
    await expect(page.getByLabel(/Proposed next step/)).toHaveValue(nextStep);
    await expect(page.getByRole("group", { name: "Attendance", exact: true }).getByRole("radio", { name: /^5 —/ })).toBeChecked();

    await page.getByRole("button", { name: "Publish review" }).click();
    await expect(page.getByText(`Review for ${employee.name} published.`, { exact: true })).toBeVisible();
    await fillReview(staleEditor);
    await staleEditor.getByRole("button", { name: "Publish review" }).click();
    await expect(staleEditor.getByRole("alert").filter({ hasText: "A review already exists for this employee and month." })).toBeVisible();
    await expect.poll(async () => (await matchingReviews()).length).toBe(1);
    await staleEditor.close();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Monthly check-ins" })).toBeVisible();
    await signIn(page, employee.id);
    const review = page.getByRole("article").filter({ hasText: feedback });
    await expect(review).toBeVisible();
    await expect(review.getByRole("heading", { name: formatMonth(month), exact: true })).toBeVisible();
    await expect(review.getByText("Excellent", { exact: true })).toBeVisible();
    await review.getByText("Review acknowledgment", { exact: true }).click();
    await review.getByRole("button", { name: "Acknowledge review" }).click();
    await expect(review.getByText("Acknowledged", { exact: true })).toBeVisible();
    await expect(review.getByText(nextStep, { exact: true })).toBeVisible();
    await expect.poll(async () => (await matchingReviews())[0]?.acknowledgedAt).toBeTruthy();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Monthly check-ins" })).toBeVisible();
    await signIn(page, colleague.id);
    await expect(page.getByRole("heading", { name: "Review timeline" })).toBeVisible();
    await expect(review).toHaveCount(0);
  } finally {
    await database.query(`DELETE FROM public."ReviewDraft" WHERE ${draftWhere}`, draftKey);
    await database.query(`DELETE FROM public."Review" WHERE ${reviewWhere}`, key);
    await database.end();
  }
});
