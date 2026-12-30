import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const size = { width: 1600, height: 1000 };
const context = await b.newContext({
  viewport: size,
  recordVideo: { dir: "logs/record", size },
});
const p = await context.newPage();
p.setDefaultTimeout(9000);
const click = async (s) => p.getByText(s, { exact: true }).first().click();
const show = async (msg, ms = 4200) => {
  await p.evaluate((msg) => {
    const caption =
      document.querySelector("#caption") || document.createElement("div");
    caption.id = "caption";
    caption.style.cssText =
      "position:fixed;z-index:99;bottom:22px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#122441;color:#fff;padding:15px 28px;font:500 22px Segoe UI,sans-serif;border-radius:12px;border-left:5px solid #7fe3cb;box-shadow:0 6px 20px #1725801c;pointer-events:none";
    caption.textContent = msg;
    document.body.append(caption);
  }, msg);
  await p.waitForTimeout(ms);
};
try {
  await p.goto(pathToFileURL("site/demo/index.html").href);
  await show("IntakeAI    /    From a first enquiry to a qualified deal", 3100);
  await click("Avery Chen");
  await click("Automation");
  await show("01    A guided interview adapts to the requested service.", 3100);
  await p.click(".choice button");
  await show("The brief fills in as the conversation progresses.", 3100);
  await click("$5,000");
  await click("ASAP");
  await show("Budget and urgency change the score immediately.", 3500);
  await click("Email");
  await p.click("[data-answer]");
  await show(
    "A completed enquiry becomes one CRM record. No real email is sent.",
    4200,
  );
  await p.click("[data-id]");
  await p.click("dialog summary");
  await p.waitForTimeout(4300);
  await p.click("dialog details:nth-of-type(2) summary");
  await p.locator("dialog").evaluate((d) => (d.scrollTop = d.scrollHeight));
  await p.waitForTimeout(3800);
  await p.keyboard.press("Escape");
  await click("Pipeline");
  await show(
    "02    The sales team can now review Avery’s $5,000 opportunity.",
    4800,
  );
  await p.fill("input", "Avery");
  await show("Find a client by name or search the requested outcome.", 3800);
  await p.locator('[data-card="1201"]').dragTo(p.locator('[data-lane="1"] h2'));
  await show("Move the lead to Qualified after the first call.", 3800);
  await p.selectOption('[data-stage="1201"]', "2");
  await show("The stage menu works with a keyboard or touch screen.", 3900);
  await p.fill("input", "");
  await p.selectOption("#priority", "80");
  await show(
    "Focus on high-scoring enquiries and export the filtered pipeline.",
    4100,
  );
  await click("Analytics");
  await show(
    "03    Open value and won budgets are calculated from the current pipeline.",
    5300,
  );
  await click("Pipeline");
  await p.selectOption('[data-stage="1201"]', "3");
  await show("The proposal is accepted. Mark the opportunity as won.", 3900);
  await click("Analytics");
  await show(
    "Won budget increases by $5,000. Open value drops by the same amount.",
    4900,
  );
  await show(
    "Try it yourself    /    Browser simulation with fictional customer data",
    4000,
  );
} finally {
  await context.close();
  await p.video().saveAs("logs/intake.webm");
  await b.close();
}
