import { expect, type Page } from "@playwright/test";

/** The store's number-entry device: type the ticket number and press 호출. */
export async function callNumber(staff: Page, number: string) {
  for (const d of number) await staff.getByRole("button", { name: `숫자 ${d}` }).click();
  await expect(staff.getByTestId("pad-display")).toHaveText(number);
  await staff.getByRole("button", { name: "호출", exact: true }).click();
}

export async function orderTwoBrands(kiosk: Page) {
  await kiosk.getByRole("button", { name: "주문하기" }).click();
  await kiosk.getByRole("tab", { name: /^비비고고/ }).click();
  await kiosk.getByRole("button", { name: /오색비빔밥/ }).first().click();
  await kiosk.getByRole("tab", { name: /^값찌개/ }).click();
  await kiosk.getByRole("button", { name: /순두부찌개\(밥포함\)/ }).first().click();
  await expect(kiosk.getByText("번호표가 2장 나와요")).toBeVisible();
  await kiosk.getByRole("button", { name: /결제하기/ }).click();
  await kiosk.getByRole("button", { name: "모의 결제 완료" }).click();
  await expect(kiosk.getByTestId("ticket")).toHaveCount(2);
}

