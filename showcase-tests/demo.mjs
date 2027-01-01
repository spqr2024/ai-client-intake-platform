import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const url = process.env.DEMO_URL || pathToFileURL("site/demo/index.html").href;
const shots = "docs/images";
fs.mkdirSync(shots, { recursive: true });
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium && process.env.BROWSER_CHANNEL
      ? { channel: process.env.BROWSER_CHANNEL }
      : {},
  );
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = async (text) =>
      p.getByText(text, { exact: true }).first().click();
    const shot = async (name) => {
      if (engine === chromium && process.env.CAPTURE)
        await p.screenshot({ path: shots + "/" + name + ".png" });
    };
    const fit = async () =>
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        p.url().split("#").pop(),
      );
    await p.goto(url);
    await p.waitForSelector(".composer");
    await click("Avery Chen");
    await click("Automation");
    await p.click(".choice button");
    await p.fill("input", "-400");
    await p.click("form button");
    assert.match(await p.innerText(".error"), /whole/);
    await click("$5,000");
    await click("ASAP");
    await fit();
    await shot("chat");
    await click("Email");
    await p.click("[data-answer]");
    await p.waitForSelector("[data-id]");
    assert.equal(await p.innerText(".ring b"), "90");
    await p.click("[data-id]");
    await p.click('summary:text-is("Conversation replay")');
    await shot("brief");
    await p.keyboard.press("Escape");
    await click("Handoff");
    await p.click('[data-step="5"]');
    assert.match(await p.innerText(".telegram"), /Avery Chen/);
    await p.click("#next");
    await click("Request details");
    await click("Qualify lead");
    assert.match(await p.innerText(".frame"), /Qualified/);
    await click("Pipeline");
    await p.selectOption('main [data-stage="1201"]', "0");
    await p.waitForSelector(".card");
    assert.equal(await p.locator(".card").count(), 17);
    await shot("pipeline");
    if (engine === chromium) {
      await p
        .locator('[data-card="1201"]')
        .dragTo(p.locator('[data-lane="1"] h2'));
      assert.equal(
        await p.locator('main [data-stage="1201"]').inputValue(),
        "1",
      );
    }
    await p.selectOption('main [data-stage="1201"]', "3");
    await p.reload();
    await p.waitForSelector(".card");
    assert.equal(await p.locator('main [data-stage="1201"]').inputValue(), "3");
    await p.fill("input", "Avery");
    assert.equal(await p.locator(".card").count(), 1);
    if (engine === chromium) {
      const download = p.waitForEvent("download");
      await p.click("#export");
      const csv = fs.readFileSync(await (await download).path(), "utf8");
      assert.match(csv, /Avery Chen/);
      assert.doesNotMatch(csv, /Maya Bell/);
    }
    await click("Analytics");
    assert.equal(await p.innerText(".metric"), "17");
    assert.equal(await p.locator(".metric").nth(2).innerText(), "$13,200");
    await shot("analytics");
    await p.click("#reset");
    await click("Restore sample data");
    assert.equal(await p.innerText(".metric"), "16");
    for (const width of [1440, 768, 390, 320]) {
      await p.setViewportSize({ width, height: width > 500 ? 900 : 844 });
      for (const route of ["chat", "flow", "board", "analytics"]) {
        await p.goto(url + "#" + route);
        await p.waitForSelector(
          {
            chat: ".composer",
            flow: ".frame",
            board: ".card",
            analytics: ".metric",
          }[route],
        );
        await fit();
        if (width === 390) await shot("mobile-" + route);
        if (engine === chromium && width === 1440) {
          await p.addScriptTag({
            path: process.env.AXE_PATH || "node_modules/axe-core/axe.min.js",
          });
          const issues = await p.evaluate(async () =>
            (
              await axe.run(document, {
                runOnly: {
                  type: "tag",
                  values: ["wcag2a", "wcag2aa", "wcag21aa"],
                },
              })
            ).violations.map((v) => [
              v.id,
              v.nodes[0]?.target,
              v.nodes[0]?.failureSummary,
            ]),
          );
          console.log(route, JSON.stringify(issues));
          if (issues.length) process.exitCode = 1;
        }
      }
    }
    for (const channel of ["Phone", "Telegram"]) {
      await click("Intake chat");
      await p.waitForSelector(".composer");
      await p.fill("input", "<b>Sample</b>");
      await p.press("input", "Enter");
      await click("Website");
      await p.click(".choice button");
      await click("$1,500");
      await click("Next month");
      await click(channel);
      await p.click("[data-answer]");
      await p.click("[data-id]");
      await fit();
      assert.equal(await p.innerText("dialog h2"), "<b>Sample</b>");
      await p.click("[data-close]");
      await click("New chat");
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS",
      engine.name(),
      "chat, validation, scoring, lead, CRM, persistence, analytics, reset, layout, input escaping",
    );
  } finally {
    await browser.close();
  }
}
