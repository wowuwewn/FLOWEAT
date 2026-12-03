import { devices, expect, test } from "@playwright/test";

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["iPhone 13"];
test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

test("home leads from wait and seats to menu, map detail and order tracking", async ({ page }) => {
  await page.goto("/app?t=12:20");
  const map = page.getByTestId("commons-map").first();
  await expect(map).toBeVisible();
  // swipes starting on the map scroll the page while the map is not zoomed
  await expect(map).toHaveCSS("touch-action", "pan-y");

  // seats: one tap, both 4-seat and single-seat units are reported
  await page.getByRole("tab", { name: "좌석" }).click();
  await expect(page.getByText("4인 테이블이 비어 보여요")).toBeVisible();
  await expect(page.getByText("1인석이 비어 보여요")).toBeVisible();

  // menu: one tap to a searchable list with prep times
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "메뉴" }).click();
  await page.getByRole("searchbox").fill("찌개");
  await expect(page.getByRole("link", { name: /순두부찌개/ }).first()).toBeVisible();

  // kiosk list is reachable and in sync with the map selection
  await page.getByRole("link", { name: "지금" }).click();
  await page.getByRole("tab", { name: "대기열" }).click();
  await page.getByRole("button", { name: /^오른쪽 가운데,/ }).click();
  await expect(page.getByText(/한 건에 평균/)).toBeVisible();

  // zoom controls exist for people who cannot pinch
  await page.getByRole("button", { name: "지도 확대" }).click();
  await expect(page.getByRole("button", { name: "처음 보기로" })).toBeVisible();
});

test("360° look-around opens over the whole app, moves between spots and closes", async ({ page }) => {
  await page.goto("/app?t=12:20");
  await page.getByRole("button", { name: /^식당 둘러보기/ }).click();
  const dialog = page.getByRole("dialog", { name: "식당 둘러보기 360°" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("tab", { name: "매장 카운터" }).click();
  await expect(dialog.getByRole("tab", { name: "매장 카운터" })).toHaveAttribute("aria-selected", "true");
  await dialog.getByRole("button", { name: "닫기" }).click();
  await expect(dialog).toBeHidden();
});
