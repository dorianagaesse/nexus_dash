import { expect, test, type Page } from "@playwright/test";

import { prisma } from "../../lib/prisma";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import { uniqueProjectName } from "./helpers/project-helpers";

const DENSE_CARD_COUNT = 12;
const FIRST_CARD_TITLE = `Context card ${DENSE_CARD_COUNT}`;
const LAST_CARD_TITLE = "Context card 1";

async function openContextPanel(page: Page, cardCount: number) {
  const userId = await signInAsVerifiedUser(page);
  const project = await prisma.project.create({
    data: {
      name: uniqueProjectName("context-scroll"),
      ownerId: userId,
      memberships: { create: { userId, role: "owner" } },
      resources: {
        create: Array.from({ length: cardCount }, (_, index) => ({
          type: "context-card",
          name: `Context card ${index + 1}`,
          content: "<p>Project information for the team.</p>",
          createdAt: new Date(Date.UTC(2026, 11, 1, 0, index)),
          createdByUserId: userId,
        })),
      },
    },
    select: { id: true },
  });

  await page.goto(`/projects/${project.id}`);
  await page.getByRole("button", { name: /Project context/ }).click();
  return page.getByRole("region", { name: "Context cards" });
}

test("bounds the desktop grid and keyboard-opens a card below the fold", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const scroller = await openContextPanel(page, DENSE_CARD_COUNT);
  await expect(scroller.getByRole("article")).toHaveCount(DENSE_CARD_COUNT);

  const { clientHeight, scrollHeight, clientWidth, scrollWidth } = await scroller.evaluate(
    (element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    })
  );
  expect(scrollHeight).toBeGreaterThan(clientHeight);
  expect(clientHeight).toBeLessThan(450);
  expect(scrollWidth).toBe(clientWidth);

  await scroller.focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press("Tab");
  await expect(scroller.getByRole("button", { name: FIRST_CARD_TITLE, exact: true })).toBeFocused();

  const lastCard = scroller.getByRole("button", { name: LAST_CARD_TITLE, exact: true });
  await lastCard.focus();
  await expect(lastCard).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: LAST_CARD_TITLE })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(lastCard).toBeFocused();
});

test.describe("mobile context cards", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("scrolls a dense list horizontally inside the page and opens the final card", async ({ page }) => {
    const scroller = await openContextPanel(page, DENSE_CARD_COUNT);
    await expect(scroller.getByRole("article")).toHaveCount(DENSE_CARD_COUNT);

    const metrics = await scroller.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      pageWidth: document.documentElement.scrollWidth,
    }));
    expect(metrics.scrollWidth).toBeGreaterThan(metrics.clientWidth);
    expect(metrics.scrollHeight).toBe(metrics.clientHeight);
    expect(metrics.pageWidth).toBe(390);

    const lastCard = scroller.getByRole("button", { name: LAST_CARD_TITLE, exact: true });
    await expect(lastCard).not.toBeInViewport();
    await lastCard.tap();
    await expect(page.getByRole("dialog", { name: LAST_CARD_TITLE })).toBeVisible();
  });

  test("fits a single card without scrolling", async ({ page }) => {
    const scroller = await openContextPanel(page, 1);
    const card = scroller.getByRole("article");
    await expect(card).toBeVisible();

    const { clientWidth, scrollWidth, cardWidth } = await scroller.evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      cardWidth: element.querySelector("article")?.getBoundingClientRect().width ?? 0,
    }));
    expect(scrollWidth).toBe(clientWidth);
    expect(cardWidth).toBeGreaterThanOrEqual(clientWidth - 10);
  });
});
