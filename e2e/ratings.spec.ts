import { devices, expect, test } from "@playwright/test";

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["iPhone 13"];
test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

test("menu ratings: rate with stars only or a line, see the average, edit, delete, keep after reload, sort", async ({ page }) => {
  await page.goto("/app/menu/bibigogo?t=12:20");
  const rows = page.getByTestId("menu-list").locator("button[data-menu]");
  await expect(rows.first()).toBeVisible();
  // nothing is invented: every menu starts empty
  await expect(rows.first()).toContainText("아직 평가가 없어요");
  const third = rows.nth(2);
  const thirdId = (await third.getAttribute("data-menu"))!;

  // stars only is enough
  await third.click();
  const sheet = page.getByTestId("menu-sheet");
  await expect(sheet).toContainText("아직 평가가 없어요");
  await sheet.getByRole("button", { name: "내 평가 남기기" }).click();
  await expect(sheet.getByRole("button", { name: "등록" })).toBeDisabled();
  await sheet.getByRole("radio", { name: "별 4개" }).click();
  await sheet.getByRole("button", { name: "등록" }).click();
  await expect(sheet.getByRole("status")).toHaveText("평가를 남겼어요");
  await expect(sheet.getByTestId("menu-rating")).toContainText("4.0");
  await expect(sheet.getByTestId("menu-rating")).toContainText("평가 1개");
  await page.keyboard.press("Escape");
  await expect(page.locator(`button[data-menu="${thirdId}"]`)).toContainText("4.0");

  // one per menu: writing again edits, the count stays 1; the line is capped at 100 characters
  await page.locator(`button[data-menu="${thirdId}"]`).click();
  await sheet.getByRole("button", { name: "내 평가 고치기" }).click();
  await sheet.getByRole("radio", { name: "별 5개" }).click();
  await sheet.getByPlaceholder("한 줄 후기 (선택)").fill("국물이 진해요 ".repeat(20));
  await expect(sheet.getByText("100/100")).toBeVisible();
  await sheet.getByRole("button", { name: "고치기" }).click();
  await expect(sheet.getByTestId("menu-rating")).toContainText("5.0");
  await expect(sheet.getByTestId("menu-rating")).toContainText("평가 1개");
  await expect(sheet.getByRole("list", { name: "최근 후기" })).toContainText("국물이 진해요");
  await page.keyboard.press("Escape");

  // survives a reload; highest rated first puts it on top, unrated keep the kiosk order after it
  await page.reload();
  await expect(page.locator(`button[data-menu="${thirdId}"]`)).toContainText("5.0");
  const before = await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-menu")));
  await page.getByRole("radio", { name: "평점 높은 순" }).click();
  await expect(rows.first()).toHaveAttribute("data-menu", thirdId);
  const after = await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-menu")));
  expect(after.slice(1)).toEqual(before.filter((id) => id !== thirdId));

  // delete brings back the empty state
  await page.locator(`button[data-menu="${thirdId}"]`).click();
  await sheet.getByRole("button", { name: "삭제" }).click();
  await expect(sheet.getByRole("status")).toHaveText("평가를 지웠어요");
  await expect(sheet.getByTestId("menu-rating")).toContainText("아직 평가가 없어요");
});

test("a rate link opens the form for that menu straight away", async ({ page }) => {
  await page.goto("/app/menu/bibigogo?t=12:20");
  const id = (await page.getByTestId("menu-list").locator("button[data-menu]").first().getAttribute("data-menu"))!;
  await page.goto(`/app/menu/bibigogo?t=12:20&rate=${id}`);
  await expect(page.getByTestId("menu-sheet").getByRole("radiogroup", { name: "별점" })).toBeVisible();
});
