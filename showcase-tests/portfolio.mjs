import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium && process.env.BROWSER_CHANNEL
      ? { channel: process.env.BROWSER_CHANNEL }
      : {},
  );
  try {
    const p = await b.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      process.env.SHOWCASE_URL || pathToFileURL("site/index.html").href,
    );
    for (const width of [320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        String(width),
      );
    }
    await p.locator("#budget").press("Home");
    assert.equal(await p.innerText("#score"), "75");
    await p.locator("#budget").press("End");
    assert.equal(await p.innerText("#score"), "95");
    if (engine === chromium) {
      await p.addScriptTag({
        path: process.env.AXE_PATH || "node_modules/axe-core/axe.min.js",
      });
      const errors = await p.evaluate(async () =>
        (
          await axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          })
        ).violations.map((x) => [x.id, x.nodes[0].target]),
      );
      assert.deepEqual(errors, []);
    }
    if (!process.env.SHOWCASE_URL) {
      await p.route("**/health", (route) =>
        route.fulfill({
          json: { status: "ok" },
          headers: { "Access-Control-Allow-Origin": "*" },
        }),
      );
      await p.click("#launch");
      await p.waitForSelector("text=The API is ready");
      await p.keyboard.press("Escape");
      await p.route("**/health", (route) => route.abort());
      await p.click("#launch");
      await p.waitForSelector("text=Still waiting for the API");
      await p.click('dialog a[href="demo/index.html"]');
      await p.locator(".composer input").waitFor();
      assert.equal(await p.locator("h1").innerText(), "Start a conversation");
    } else {
      await p.click("#launch");
      await p.waitForSelector("text=The API is ready", { timeout: 95000 });
      await p.keyboard.press("Escape");
      await p.locator("video").evaluate((v) => v.play());
      await p.waitForFunction(
        () => document.querySelector("video").currentTime > 0,
      );
    }
    assert.deepEqual(errors, []);
    console.log("Portfolio checks passed", engine.name());
  } finally {
    await b.close();
  }
}
