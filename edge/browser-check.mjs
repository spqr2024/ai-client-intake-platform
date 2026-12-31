// Run in the disposable CI fixture after starting Wrangler and the local API.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch();
const url = "http://127.0.0.1:8352";
const page = await browser.newPage();
page.setDefaultTimeout(15000);
try {
  await page.goto(url);
  await page.locator("h1").first().waitFor();
  await page.goto(url+"/admin/login");
  await page.locator("input[type=email]").fill(process.env.ADMIN_EMAIL);
  await page.locator("input[type=password]").fill(process.env.ADMIN_PASSWORD);
  await page.getByRole("button",{name:"Sign in"}).click();
  await page.waitForURL("**/admin");
  const card=page.locator("a[href*='/admin/leads/']").first();
  await card.waitFor({state:"attached"});
  const href=await card.getAttribute("href");
  assert.match(href,/view\?id=\d+/);
  await page.goto(url+href);
  await page.waitForFunction(()=>/Budget|Timeline/.test(document.body.innerText));
  await page.goto(url+"/admin/integrations");
  await page.getByText(/query succeeded/).waitFor();
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  }
  console.log("PASS sign in, lead detail, integration status and responsive layout");
} finally {
  await browser.close();
}
