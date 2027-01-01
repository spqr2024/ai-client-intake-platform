import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const b = await chromium.launch(
  process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {},
);
const size = { width: 1440, height: 810 };
const base = pathToFileURL("site/index.html").href;
const wait = (t) => new Promise((r) => setTimeout(r, t));
fs.mkdirSync("logs/record", { recursive: true });
try {
  // Capture only the public response to a fictitious first name. Never submit a lead.
  const live = await b.newPage({ viewport: size });
  live.setDefaultTimeout(90000);
  await live.goto("https://intake-web.onrender.com/");
  await live.locator("button.fixed").click();
  const input = live.locator("div.fixed input[placeholder]");
  await live
    .locator("div.fixed")
    .getByText(/May I have your name/)
    .waitFor();
  await input.fill("Avery");
  await input.press("Enter");
  await live.getByText("Website", { exact: true }).first().waitFor();
  await wait(600);
  await live.screenshot({ path: "logs/chat-live.png" });
  await live.close();
  const ctx = await b.newContext({
    viewport: size,
    recordVideo: { dir: "logs/record", size },
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const show = async (chapter, copy, ms = 3800) => {
    await p.evaluate(
      ([chapter, copy]) => {
        let box = document.getElementById("caption");
        if (!box) {
          box = document.createElement("div");
          box.id = "caption";
          document.body.append(box);
          box.style.cssText =
            "position:fixed;z-index:5000;bottom:0;left:0;width:100%;height:76px;background:#10203f;display:flex;align-items:center;justify-content:center;gap:28px;color:white;font:500 23px Segoe UI, sans-serif;pointer-events:none";
        }
        box.replaceChildren();
        const c = document.createElement("b");
        c.style.cssText = "font-size:16px;letter-spacing:2px;color:#98f3d4";
        c.textContent = chapter;
        box.append(c, copy);
      },
      [chapter, copy],
    );
    await wait(ms);
  };
  await p.goto(base, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({
    content:
      ".hero{padding:35px 0}header .bar{padding:14px 0}.art{padding-block:40px} .white{display:none}#tour{display:none}footer{display:none}",
  });
  await p.screenshot({ path: "site/cover.png" });
  await show(
    "INTAKEAI  /  2.6",
    "Turn the first conversation into a brief your team can act on.",
    4200,
  );
  await p.locator("#budget").focus();
  for (let i = 0; i < 10; i++) {
    await p.keyboard.press("ArrowRight");
    await wait(80);
  }
  await show(
    "PRIORITY",
    "Adjust the budget to see how it affects the score.",
    2900,
  );
  await p.goto(pathToFileURL("logs/chat-live.png").href);
  await show(
    "LIVE CHAT",
    "A real chat response on Render. The first question starts the brief.",
    4900,
  );
  await p.goto(pathToFileURL("site/demo/index.html").href);
  await p.addStyleTag({
    content:
      "footer{display:none}.heading{margin:10px 0 14px}.heading h1{font-size:32px}.bar{min-height:62px}.chat{height:510px;min-height:510px}main{padding-top:10px}.brief .pad{padding:14px 22px}.brief dl div{padding:5px 0} .lane{padding:10px}",
  });
  await show(
    "01   /   SANDBOX",
    "Follow Avery’s sample enquiry without submitting any personal data.",
    3500,
  );
  await click("Avery Chen");
  await wait(850);
  await click("Automation");
  await show("INTAKE", "Avery wants to automate sales enquiries.", 3200);
  await p.click(".choice button");
  await wait(950);
  await click("$5,000");
  await wait(900);
  await click("ASAP");
  await show(
    "02   /   QUALIFICATION",
    "Budget, urgency and goals update the opportunity score.",
    3700,
  );
  await click("Email");
  await wait(900);
  await p.click("[data-answer]");
  await show(
    "BRIEF",
    "Seven answers. A score of 90. One new CRM record.",
    4000,
  );
  await click("Handoff");
  for (const [i, text] of [
    [1, "The summary keeps the goal and preferred contact together."],
    [3, "Each score has a breakdown the manager can inspect."],
    [4, "The opportunity enters the New column."],
    [5, "Preview the Telegram alert. No message leaves this demo."],
    [6, "The manager can request details or qualify the enquiry."],
  ]) {
    await p.click('[data-step="' + i + '"]');
    if (i === 3) await p.click(".frame summary");
    await show("03   /   HANDOFF", text, 3700);
  }
  await click("Qualify lead");
  await wait(1000);
  await click("Pipeline");
  await show(
    "04   /   CRM",
    "Avery is now in Qualified. Open any card to review its history.",
    3900,
  );
  await p.fill("input", "Avery");
  await p.selectOption('[data-stage="1201"]', "2");
  await show(
    "PROPOSAL",
    "Move the deal to Proposal after agreeing on scope.",
    3500,
  );
  await p.selectOption('[data-stage="1201"]', "3");
  await show(
    "WON",
    "The client accepts. The pipeline updates immediately.",
    3100,
  );
  await click("Analytics");
  await show(
    "05   /   ANALYTICS",
    "Won budgets rise from $8,200 to $13,200 in this example.",
    4600,
  );
  await p.goto(base, { waitUntil: "domcontentloaded" });
  await p.locator("#workspace").evaluate((el) => {
    document.documentElement.style.scrollBehavior = "auto";
    el.scrollIntoView();
  });
  await show(
    "TRY IT YOURSELF",
    "Explore the sandbox or start your own conversation.",
    4000,
  );
  await ctx.close();
  await p.video().saveAs("logs/intake.webm");
} finally {
  await b.close();
}
