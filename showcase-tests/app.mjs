import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const base = process.env.APP_URL || "http://127.0.0.1:3250";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(14000);
  p.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 100)));
  fs.mkdirSync("docs/images", { recursive: true });
  async function shot(name) {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(850);
    const text = await p.innerText("body");
    console.log(
      name,
      text.slice(0, 195).replaceAll("\n", " "),
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    );
    assert.doesNotMatch(
      text,
      /Internal Server Error|Failed to fetch|Application error/,
    );
    await p.screenshot({ path: "docs/images/" + name + ".png" });
  }
  await p.goto(base);
  await p.getByText("Chat with us").click();
  const input = p.getByPlaceholder(/Type your answer/);
  for (const text of [
    "Website",
    "Build a bilingual catalogue for an independent design studio.",
    "$5000",
  ]) {
    await input.fill(text);
    await input.press("Enter");
    await p.waitForTimeout(1100);
  }
  await shot("hero-chat");
  await p.goto(base + "/admin/login");
  await p.fill("[type=password]", process.env.ADMIN_PASSWORD);
  await p.click("button[type=submit]");
  await p.waitForURL(base + "/admin");
  await p.waitForSelector('a[href^="/admin/leads/"]:visible');
  await shot("leads");
  await p
    .getByText(/Kanban/)
    .first()
    .click();
  await shot("dashboard-kanban");
  await p.goto(base + "/admin/leads/1");
  await p
    .getByText(/Conversation replay/)
    .first()
    .waitFor();
  await shot("lead-detail");
  await p
    .getByText(/Conversation replay/)
    .first()
    .click();
  await p.waitForTimeout(700);
  const play = p
    .locator("button")
    .filter({ hasText: /▶ Replay/ })
    .first();
  if (await play.isEnabled()) await play.click();
  await p.waitForTimeout(1300);
  await shot("conversation-replay");
  for (const [path, name] of [
    ["analytics", "analytics-ai"],
    ["workflows", "workflow-builder"],
    ["kb", "knowledge-base"],
    ["settings", "settings-integrations"],
  ]) {
    await p.goto(base + "/admin/" + path);
    await p.waitForTimeout(1300);
    if (path === "settings")
      await p
        .getByText(/Integrations/)
        .first()
        .click();
    if (path === "analytics") {
      let section = p.getByText(/AI conversation analytics/i).first();
      if (await section.count()) await section.scrollIntoViewIfNeeded();
    }
    await shot(name);
  }
  await p.setViewportSize({ width: 393, height: 852 });
  await p.goto(base + "/admin");
  await p.waitForSelector('a[href^="/admin/leads/"]:visible');
  await shot("mobile-dashboard");
  await p.click('[aria-label="Open navigation menu"]');
  await shot("mobile-navigation");
} finally {
  await browser.close();
}
