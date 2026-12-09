import { expect, test } from "@playwright/test";

const preview = "/es/lab/voto-preview?hanzi=%E6%9C%8B%E5%8F%8B";

test("votación del alumno: estados y móvil pequeño", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(preview);

  const choices = page.getByRole("radio");
  await expect(choices).toHaveCount(4);
  await expect(page.getByText("pinyin", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Selecciona una respuesta")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight))
    .toBe(true);

  await choices.nth(1).click();
  await expect(choices.nth(1)).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("Respuesta guardada")).toBeVisible();

  await choices.nth(2).click();
  await expect(choices.nth(1)).toHaveAttribute("aria-checked", "false");
  await expect(choices.nth(2)).toHaveAttribute("aria-checked", "true");
  await page.screenshot({ path: "reports/design-qa-voto/mobile-saved.png", fullPage: true });
});

test("votación del alumno: escritorio y hanzi largo", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/es/lab/voto-preview?hanzi=%E5%AD%A6%E4%B9%A0%E4%B8%AD%E6%96%87");
  await expect(page.getByText("学习中文", { exact: true })).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await page.screenshot({ path: "reports/design-qa-voto/desktop-empty.png", fullPage: true });
});
