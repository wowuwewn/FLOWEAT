import { expect, test, type Page } from "@playwright/test";

// the e2e server is the laptop-demo server: the operator key lets the split demo reset its session
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("floweat.operatorKey", "e2e-operator"));
});

const action = (page: Page) => page.getByTestId("guide-action");

/** Presses only what the guide points at: its own pulsing button, or the outlined control inside a screen. */
async function followGuide(page: Page) {
  const seen: string[] = [];
  for (let i = 0; i < 60; i++) {
    const label = await action(page).locator("p").first().innerText();
    if (!seen.includes(label)) seen.push(label);
    if (/AI 분석/.test(label)) break;
    const btn = action(page).locator(".guide-pulse");
    if ((await btn.count()) && (await btn.isVisible()) && !/AI 분석 보기/.test(await btn.innerText())) {
      await btn.click();
      await page.waitForTimeout(1200);
      continue;
    }
    for (const f of page.frames()) {
      if (f === page.mainFrame()) continue;
      const t = f.locator('[data-guide-target=""]').first();
      if (!(await t.count().catch(() => 0)) || !(await t.isVisible().catch(() => false))) continue;
      if ((await t.getAttribute("role")) === "radiogroup") await t.getByRole("radio").nth(3).click();
      else await t.click();
      break;
    }
    await page.waitForTimeout(900);
  }
  return seen;
}

test("the guided tour completes by pressing only what it highlights, then offers the AI analysis", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const s = `GD${Date.now().toString(36).slice(-5).toUpperCase()}`;
  await page.goto(`/demo/split?s=${s}&sc=peak`);
  await expect(action(page)).toContainText("1단계");

  // step 1: only the student phone is in use; the others say when their turn comes
  await expect(page.locator('section[aria-label="학생 휴대폰"] [data-testid="pane-wait"]')).toHaveCount(0);
  await expect(page.locator('section[aria-label="모의 키오스크"] [data-testid="pane-wait"]')).toContainText("② 키오스크 주문 때 써요");

  const seen = await followGuide(page);
  expect(seen.map((l) => l.split(" · ")[0])).toEqual(["1단계", "2단계", "3단계", "4단계", "5단계", "더 해 보기", "마지막"]);

  // the end: one summary with the AI analysis as the next thing, and a way to start over
  const done = page.getByRole("dialog", { name: /체험 완료/ });
  await expect(done).toBeVisible();
  await expect(done.getByRole("link", { name: "AI 분석 보기" })).toHaveAttribute("href", "/ops");
  await done.getByRole("button", { name: "처음부터 다시" }).click();
  await expect(action(page)).toContainText("1단계");
});

test("entering from the landing page's start button, the guide still moves past the kiosk order", async ({ page, context }) => {
  // regression: entered by client-side navigation the split demo missed the new order and the guide stayed at step 2
  const s = `GL${Date.now().toString(36).slice(-5).toUpperCase()}`;
  await context.addInitScript((code) => localStorage.setItem("floweat.session", code), s);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForTimeout(3000);
  await page.getByRole("link", { name: /FLOWEAT 체험 시작/ }).click();
  await expect(action(page)).toContainText("1단계");
  await action(page).locator(".guide-pulse").click();
  await expect(action(page)).toContainText("2단계");
  const kiosk = page.frames().find((f) => /\/kiosk/.test(f.url()))!;
  for (let i = 0; i < 4; i++) {
    await kiosk.locator('[data-guide-target=""]').first().click();
    await page.waitForTimeout(900);
  }
  await expect(action(page)).toContainText("3단계", { timeout: 10_000 });
});
