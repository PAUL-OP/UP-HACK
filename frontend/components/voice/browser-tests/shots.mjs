// Screenshots for the documents. First start the sample app with SEED_FILE set, then:
//   node shots.mjs <seed file> <folder for the pictures>      (from the test copy, next to its packages)
// "phone-app" pictures imitate the installed app: same size, no footer. They are not from a real phone.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const [, , seedFile, out] = process.argv;
const seed = JSON.parse(readFileSync(seedFile, "utf8"));
const APP = `http://localhost:${3123 + Number(process.env.PORT_OFFSET || 0)}`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });

async function take(size, { language = "en", as, app = false }, pages) {
  const phone = size.width < 1024;
  const context = await browser.newContext({ viewport: size, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
  await context.addInitScript((l) => localStorage.getItem("kalasetu-language") ?? localStorage.setItem("kalasetu-language", l), language);
  const page = await context.newPage();
  if (as) {
    await page.goto(`${APP}/account`);
    await page.fill("[name=email]", as);
    await page.fill("[name=password]", seed.password);
    await page.locator("form button[type=submit]").click();
    await page.waitForSelector("form", { state: "detached" }).catch(() => {});
    await page.waitForTimeout(800);
  }
  for (const [name, path, then] of pages) {
    await page.goto(APP + path);
    if (app) await page.addStyleTag({ content: ".site-footer{display:none}" });
    await page.waitForLoadState("networkidle").catch(() => {});
    await then?.(page);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${name}.png` });
  }
  await context.close();
}
const { products, workshops, artisanId, orders } = seed;
const PC = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 }, TABLET = { width: 768, height: 1024 };
const typed = async (page) => {
  await page.locator("main button").last().click();
  await page.fill("[name=price]", "21000");
  await page.fill("[name=days]", "30");
  await page.locator("form button[type=submit]").click();
};
await Promise.all([
  take(PC, { as: seed.customer }, [["desktop-home", "/"], ["desktop-market", "/market"], ["desktop-storefront", `/market/artisans/${artisanId}`], ["desktop-product", `/market/products/${products[0]}`], ["desktop-workshop", `/market/workshops/${workshops[0]}`], ["desktop-order", `/account/orders/${orders.quoted}`]]),
  take(PC, { as: seed.artisan, language: "hi" }, [["desktop-artisan", "/artisan"], ["desktop-artisan-orders", "/artisan/orders"], ["desktop-artisan-products", "/artisan/products"], ["desktop-artisan-workshops", "/artisan/workshops"]]),
  take(PHONE, {}, [["phone-browser-home", "/"], ["phone-browser-market", "/market"]]),
]);
await Promise.all([
  take(PHONE, { app: true, as: seed.customer }, [["phone-app-market", "/market"], ["phone-app-orders", "/orders"], ["phone-app-order", `/account/orders/${orders.making}`], ["phone-app-passport", `/market/passport/${orders.done}`]]),
  take(PHONE, { app: true, as: seed.artisan, language: "hi" }, [["phone-app-artisan-hi", "/artisan"], ["phone-app-order-hi", `/artisan/${orders.fresh}`], ["phone-app-voice-hi", `/artisan/${orders.fresh}/quote`], ["phone-app-confirm-hi", `/artisan/${orders.fresh}/quote`, typed], ["phone-app-progress-hi", `/artisan/${orders.making}`], ["phone-app-more-hi", "/artisan/more"]]),
  take(TABLET, { as: seed.artisan }, [["tablet-artisan", "/artisan"], ["tablet-market", "/market"]]),
]);
await browser.close();
