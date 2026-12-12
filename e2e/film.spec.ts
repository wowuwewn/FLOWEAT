import { expect, test, type Page } from "@playwright/test";
import { callNumber, orderTwoBrands } from "./helpers";

/**
 * Film mode (촬영 고정): the simulated cafeteria is reproducible, the person counts are never silently
 * cut, and orders/QR/calls/undo still run on the real clock. Preset "peak-busy" (2026-11-30 12:18:00)
 * has the right-hand door-side line (R1) at 11 waiting + 1 ordering.
 */
const FILM = "sc=peak&date=2026-11-30&t=12:18:00";
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function snapshot(page: Page) {
  await expect(page.getByTestId("home-wait")).toBeVisible();
  return {
    chip: await page.getByTestId("clock-chip").textContent(),
    wait: await page.getByTestId("home-wait").textContent(),
    // people per line as drawn on the home map (the full list lives in a sheet)
    counts: await page.locator("[data-kiosk-map]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-kiosk-map")}:${e.getAttribute("data-people")}`)),
  };
}

test.describe("film mode", () => {
  test.use(phone);

  test("same filming URL → same cafeteria after reload, after time passes and on another day", async ({ browser }) => {
    const a = await browser.newContext(phone);
    const p1 = await a.newPage();
    await p1.goto(`/app?${FILM}`);
    const first = await snapshot(p1);
    expect(first.chip).toContain("12:18:00");
    expect(first.chip).toContain("고정");
    await p1.waitForTimeout(2500);
    expect(await snapshot(p1)).toEqual(first); // paused: nothing moves
    await p1.reload();
    expect(await snapshot(p1)).toEqual(first);

    // a fresh device whose real clock says a week later
    const b = await browser.newContext(phone);
    const p2 = await b.newPage();
    await p2.clock.install({ time: new Date("2026-12-09T03:05:00Z") });
    await p2.goto(`/app?${FILM}`);
    expect(await snapshot(p2)).toEqual(first);

    // a different date, time or scenario is applied (not stuck on the old state)
    await p2.goto(`/app?sc=calm&date=2026-11-30&t=12:18:00`);
    await expect(p2.locator("[data-kiosk-map]").first()).toBeAttached();
    await expect.poll(async () => (await snapshot(p2)).counts).not.toEqual(first.counts);
    await p2.goto(`/app?${FILM.replace("12:18:00", "12:31:30")}`);
    await expect(p2.getByTestId("clock-chip")).toContainText("12:31:30");
    await Promise.all([a.close(), b.close()]);
  });

  test("person counts: exact numbers, dots + '+N' add up, map and 3D agree", async ({ page }) => {
    await page.goto(`/app?${FILM}`);
    await page.getByRole("button", { name: /^줄 전체/ }).click();
    const r1 = page.locator('button[data-kiosk="R1"]');
    await expect(r1.getByTestId("kiosk-count")).toHaveText("대기 11명");
    await expect(r1).toHaveAttribute("aria-label", /대기 11명 · 주문 중 1명/);
    const dots = r1.getByTestId("kiosk-dots");
    await expect(dots).toHaveAttribute("data-drawn", "8");
    await expect(dots).toHaveAttribute("data-overflow", "3");
    await expect(dots).toContainText("+3");
    // every kiosk: drawn + overflow = the number in words
    for (const cell of await page.locator("button[data-kiosk]").all()) {
      const n = Number((await cell.getByTestId("kiosk-count").textContent())!.match(/\d+/)![0]);
      const d = cell.getByTestId("kiosk-dots");
      expect(Number(await d.getAttribute("data-drawn")) + Number(await d.getAttribute("data-overflow"))).toBe(n);
    }
    // the map shows the same "+3" at the end of that line
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^지도로 보기/ }).click();
    await expect(page.getByRole("dialog", { name: "지도로 보기" }).locator('[data-testid="queue-overflow"][data-kiosk="R1"]')).toHaveText("+3");
    await page.getByRole("button", { name: "지도 닫기" }).click();
    // the 3D look-around: numbers and the "+N" marker come from the same snapshot as the figures
    await page.getByRole("button", { name: /^식당 둘러보기/ }).click();
    const dialog = page.getByRole("dialog", { name: "식당 둘러보기 360°" });
    await expect(dialog).toContainText("12:18 기준");
    await expect(dialog.getByText("대기 11명 · 주문 중 1명")).toHaveCount(1);
    await expect(dialog.getByText("+3명")).toHaveCount(1);
    await expect(dialog.getByRole("button", { name: "지금 상황으로" })).toHaveCount(0); // paused → never stale
    await dialog.getByRole("button", { name: "닫기" }).click();
  });

  test("settings page: presets, pause/play, back to start, leave — and leaving restores the normal state", async ({ page }) => {
    await page.goto("/app");
    await page.evaluate(() => localStorage.setItem("floweat.scenario", "skew"));
    await page.goto("/film");
    await page.getByRole("listitem").filter({ hasText: "한산한 날 · 같은 시각 비교" }).getByRole("button", { name: "적용" }).click();
    await expect(page.getByTestId("film-time")).toHaveText("12:18:00");
    await page.getByRole("button", { name: "재생" }).click();
    await expect.poll(async () => page.getByTestId("film-time").textContent(), { timeout: 5000 }).not.toBe("12:18:00");
    await page.getByRole("button", { name: "일시정지" }).click();
    const held = await page.getByTestId("film-time").textContent();
    await page.waitForTimeout(1500);
    await expect(page.getByTestId("film-time")).toHaveText(held!);
    await page.getByRole("button", { name: "시작 시각으로" }).click();
    await expect(page.getByTestId("film-time")).toHaveText("12:18:00");
    // copied URLs carry the full setting
    await expect(page.getByText(/\/app\?sc=calm&date=2026-11-30&t=12:18:00/)).toBeVisible();

    // the student app follows the saved film state without any URL
    await page.goto("/app");
    await expect(page.getByTestId("clock-chip")).toContainText("12:18:00");
    // leaving from the app: chip back to normal, scenario choice untouched, reload does not bring it back
    await page.getByTestId("clock-chip").click();
    await page.getByRole("button", { name: "고정 해제" }).click();
    await expect(page.getByTestId("clock-chip")).not.toContainText("고정");
    await page.reload();
    await expect(page.getByTestId("clock-chip")).not.toContainText("고정");
    expect(await page.evaluate(() => [localStorage.getItem("floweat.film"), localStorage.getItem("floweat.scenario")])).toEqual([null, "skew"]);
  });

  test("bad settings fall back safely and say so; ?t=live leaves film mode", async ({ page }) => {
    await page.goto("/film?t=25:00&date=2026-02-30&sc=party");
    await expect(page.getByRole("alert").filter({ hasText: "촬영 설정" })).toContainText("주소의 촬영 설정 일부를 바꿔 적용했어요");
    await expect(page.getByTestId("film-time")).toHaveText("12:20:00");
    await page.goto("/app?t=live");
    await expect(page.getByTestId("clock-chip")).not.toContainText("고정");
  });
});

test("film mode: order → QR link → call → undo → call again run on real time; sessions stay separate", async ({ browser }) => {
  test.setTimeout(90_000);
  const session = `F${Date.now().toString(36).slice(-5).toUpperCase()}`;
  const kioskCtx = await browser.newContext({ viewport: { width: 900, height: 1300 } });
  const phoneCtx = await browser.newContext(phone);
  const staffCtx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  await staffCtx.addInitScript(() => localStorage.setItem("floweat.operatorKey", "e2e-operator"));

  const kiosk = await kioskCtx.newPage();
  await kiosk.goto(`/kiosk?s=${session}&k=L2&${FILM}`);
  await orderTwoBrands(kiosk);
  const links = await kiosk.getByTestId("ticket-link").evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
  const numbers = await kiosk.getByTestId("ticket-number").allTextContents();

  const p = await phoneCtx.newPage();
  await p.goto(`/app?s=${session}&${FILM}`);
  // the film setting is saved after the page hydrates — wait for it before leaving the page
  await expect(p.getByTestId("clock-chip")).toContainText("12:18:00");
  for (const u of links) {
    await p.goto(u);
    await expect(p.getByText(/이 휴대폰에 주문을 연결했어요/)).toBeVisible();
  }
  await p.goto(`/app?s=${session}`);
  // the order passes sit on top of the home, both cooking
  await expect(p.getByTestId("home-order-pass")).toHaveCount(2);
  await expect(p.locator('[data-testid="home-order-pass"][data-status="accepted"]')).toHaveCount(2);

  const staff = await staffCtx.newPage();
  await staff.goto(`/staff?s=${session}&b=gapjjigae&${FILM}`);
  await callNumber(staff, numbers[1]);
  await expect(staff.getByRole("status")).toContainText("호출했어요");
  await expect(p.getByRole("alert").filter({ hasText: "준비 완료" })).toContainText("값찌개", { timeout: 5000 });
  await expect(p.locator('[data-testid="home-order-pass"][data-status="ready"]')).toHaveCount(1, { timeout: 5000 });
  // ready first
  await expect(p.getByTestId("home-order-pass").first()).toHaveAttribute("data-status", "ready");

  await staff.getByRole("button", { name: /호출 취소/ }).click();
  await expect(p.getByText(/호출이 취소됐어요/)).toBeVisible({ timeout: 5000 });
  await expect(p.locator('[data-testid="home-order-pass"][data-status="ready"]')).toHaveCount(0, { timeout: 5000 });
  await callNumber(staff, numbers[1]);
  await expect(p.locator('[data-testid="home-order-pass"][data-status="ready"]')).toHaveCount(1, { timeout: 5000 });

  // the simulation stayed pinned the whole time, and the order session was not touched by film mode
  await expect(p.getByTestId("clock-chip")).toContainText("12:18:00");
  expect(await p.evaluate(() => localStorage.getItem("floweat.session"))).toBe(session);

  // another session sees none of these orders
  const other = await phoneCtx.newPage();
  await other.goto(`/monitor?s=ZZZZ9&${FILM}`);
  await expect(other.getByTestId("monitor-number")).toHaveCount(0);
  await Promise.all([kioskCtx.close(), phoneCtx.close(), staffCtx.close()]);
});

test.describe("home connections", () => {
  test.use(phone);
  test("wait → menu tab store prep → menu → back → pickup location", async ({ page }) => {
    await page.goto(`/app?${FILM}`);
    await expect(page.getByTestId("home-wait")).toBeVisible();
    // how it is calculated
    await page.getByRole("button", { name: "어떻게 계산하나요?" }).first().click();
    await expect(page.getByRole("dialog")).toContainText("세 시간을 더하지 않아요");
    await page.keyboard.press("Escape");
    // per-store prep lives in the 메뉴 tab: no single time until a store is opened
    await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "메뉴" }).click();
    await expect(page.getByTestId("store-detail")).toHaveCount(0);
    await page.getByRole("radio", { name: "매장별" }).click();
    await page.getByRole("button", { name: /^값찌개/ }).click();
    await expect(page.getByTestId("store-detail")).toContainText("주문 후 예상 준비시간");
    await page.getByRole("link", { name: "메뉴 전체 보기" }).click();
    await expect(page).toHaveURL(/\/app\/menu\/gapjjigae/);
    await page.goBack();
    await page.getByRole("radio", { name: "매장별" }).click();
    await page.getByRole("button", { name: /^값찌개/ }).click();
    await page.getByRole("link", { name: "받는 곳 보기" }).click();
    // the home opens its map on the pickup layer with that store picked
    await expect(page.getByRole("tab", { name: "수령" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: "값찌개 위치를 지도에 표시" })).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("360° look-around keeps people, seats and numbers on one snapshot", () => {
  test.use(phone);
  test("when the simulation moves on, it offers to refresh and then shows the new time", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`/app?${FILM}&play=1`);
    await page.getByRole("button", { name: /^식당 둘러보기/ }).click();
    const dialog = page.getByRole("dialog", { name: "식당 둘러보기 360°" });
    await expect(dialog).toContainText("12:18 기준");
    // labels stay on the opening snapshot until asked
    await expect(dialog.getByRole("button", { name: "지금 상황으로" })).toBeVisible({ timeout: 40_000 });
    await expect(dialog).toContainText("12:18 기준");
    await dialog.getByRole("button", { name: "지금 상황으로" }).click();
    await expect(dialog).toContainText(/12:(18|19) 기준/);
    await expect(dialog.getByRole("button", { name: "지금 상황으로" })).toHaveCount(0);
    await expect(dialog.locator("canvas")).toHaveCount(1);
  });
});
