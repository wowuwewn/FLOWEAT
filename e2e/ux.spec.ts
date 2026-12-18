import { devices, expect, test } from "@playwright/test";

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["iPhone 13"];
test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

test("home routes to the fastest line, lists lines fastest first, then leads to the map, menu and details", async ({ page }) => {
  await page.goto("/app?t=12:20");
  // the first screen: the map with the route from the door, then the fastest line on top of the list
  const nav = page.getByRole("navigation", { name: "주요 화면" });
  await expect(page.getByTestId("route-map")).toBeVisible();
  await expect(page.getByTestId("home-wait")).toBeVisible();
  // the decision fits one screen; every line, fastest first, opens from the card
  await page.getByRole("button", { name: /^줄 전체/ }).click();
  const rows = page.getByRole("list", { name: "키오스크 6대, 빠른 순서" }).getByRole("button");
  await expect(rows).toHaveCount(6);
  await expect(rows.first()).toHaveAttribute("aria-pressed", "true");
  await expect(rows.first()).toHaveAccessibleName(/^1번째로 빠른 줄,/);
  expect((await page.getByTestId("home-wait").boundingBox())!.y + (await page.getByTestId("home-wait").boundingBox())!.height).toBeLessThanOrEqual((await nav.boundingBox())!.y);

  // picking another line moves the route there
  await rows.nth(3).click();
  await expect(rows.nth(3)).toHaveAttribute("aria-pressed", "true");
  const label = (await rows.nth(3).getAttribute("aria-label"))!.match(/, (.+) 키오스크,/)![1];
  await expect(page.getByTestId("route-map")).toContainText(`정문 → ${label} 줄`);
  await page.keyboard.press("Escape");

  const seats = page.getByTestId("home-seats");
  await expect(seats).toContainText(/4인 \d+개/);
  await expect(seats).toHaveAttribute("aria-label", /4인 테이블/);
  await expect(seats).toContainText("1인석");

  // seats: one tap opens the map on the seat zones
  await seats.click();
  const view = page.getByRole("dialog", { name: "지도로 보기" });
  await expect(view).toBeVisible();
  await expect(view.getByRole("tab", { name: "좌석" })).toHaveAttribute("aria-selected", "true");
  const map = view.getByTestId("commons-map");
  await expect(map).toBeVisible();
  // swipes starting on the map scroll the view while the map is not zoomed
  await expect(map).toHaveCSS("touch-action", "pan-y");
  // zoom controls exist for people who cannot pinch (the map lays itself out once its size arrives)
  await expect(async () => {
    await view.getByRole("button", { name: "지도 확대" }).click();
    await expect(view.getByRole("button", { name: "처음 보기로" })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await view.getByRole("button", { name: "지도 닫기" }).click();
  await expect(view).toBeHidden();

  // busyness by time sits one tap away
  await page.getByRole("button", { name: /^시간대별 혼잡/ }).click();
  await expect(page.getByRole("dialog", { name: "시간대별 혼잡" })).toBeVisible();
  await page.keyboard.press("Escape");

  // menu: one tap to a searchable list with prep times
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "메뉴" }).click();
  await page.getByRole("searchbox").fill("찌개");
  await expect(page.getByRole("link", { name: /순두부찌개/ }).first()).toBeVisible();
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
