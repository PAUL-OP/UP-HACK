// Sample people, products and orders for "run.mjs --demo" and "--pwa". Only for the local database:
// it is made fresh each time and deleted at the end. Every name says that it is a sample.

import { readFileSync } from "node:fs";
import { join } from "node:path";

export const DEMO = {
  password: "demo-only-local",
  artisan: "artisan@demo.example",
  customer: "customer@demo.example",
};

const day = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export async function seed({ api, stack, anon, photos, chartId }) {
  const call = async (token, method, path, body) => {
    const form = body instanceof FormData;
    const reply = await fetch(`${api}/api/market${path}`, {
      method, headers: { authorization: `Bearer ${token}`, ...(body && !form && { "content-type": "application/json" }) },
      body: body && (form ? body : JSON.stringify(body)),
    });
    if (!reply.ok) throw new Error(`demo data: ${method} ${path}: ${reply.status} ${await reply.text()}`);
    return reply.status === 204 ? null : reply.json();
  };
  const person = async (email, role, name, city) => {
    const reply = await fetch(`${stack}/auth/v1/signup`, {
      method: "POST", headers: { apikey: anon, "content-type": "application/json" }, body: JSON.stringify({ email, password: DEMO.password }),
    });
    const { access_token: token } = await reply.json();
    await call(token, "POST", "/me", { role, name, city });
    return token;
  };
  const picture = async (token, file, product) => {
    const form = new FormData();
    form.append("image", new Blob([readFileSync(join(photos, file))]), file);
    if (product) form.append("product_id", product);
    return (await call(token, "POST", "/images", form)).id;
  };

  const a = await person(DEMO.artisan, "artisan", "रामलाल (नमूना)", "भदोही");
  const c = await person(DEMO.customer, "customer", "Asha (sample)", "Lucknow");
  const shop = {
    name: "रामलाल (नमूना)", place: "औराई", district: "भदोही", experience_years: 15, craft: "knotted", skills: "गाँठ, रंगाई",
    story: "यह एक नमूना दुकान है। हमारे परिवार में तीन पीढ़ियों से कालीन बुने जाते हैं।", custom: true, workshop: true, apprentice: true, published: true,
  };
  await call(a, "PUT", "/shop", shop);
  const products = [];
  for (const [name, file, kind, price, more] of [
    ["ताज जाली कालीन (नमूना)", "taj_jali.jpg", "ready", 15000, { stock: 5, featured: true }],
    ["पच्चीकारी कालीन (नमूना)", "taj_pietra_dura.jpg", "made_to_order", 24000, { completion_days: 45, custom: true }],
    ["ज्यामिति दरी (नमूना)", "taj_geometry.jpg", "ready", 6500, { stock: 2, craft: "durrie", material: "cotton" }],
    ["नीला कालीन (नमूना)", "taj_jali.jpg", "past_work", null, {}],
  ]) {
    const { id } = await call(a, "POST", "/my/products", {
      name, description: "नमूना कालीन, हाथ से बुना हुआ।", craft: "knotted", material: "wool", width_ft: 4, length_ft: 6, kind, price_inr: price, status: "published", ...more,
    });
    await picture(a, file, id);
    products.push(id);
  }
  const workshops = [];
  for (const [kind, title, fee] of [["course", "गाँठ लगाना सीखें (नमूना)", 500], ["apprenticeship", "करघे पर छह महीने (नमूना)", 0]]) {
    const made = await call(a, "POST", "/my/workshops", {
      kind, title, description: "नमूना कार्यशाला।", craft: "knotted", place: "औराई", starts_on: day(30), ends_on: day(kind === "course" ? 31 : 210),
      duration: kind === "course" ? "2 घंटे" : "6 महीने", capacity: 6, fee_inr: fee, status: "published",
    });
    workshops.push(made.id);
  }
  await call(c, "POST", `/workshops/${workshops[0]}/bookings`, { seats: 2, note: "We are beginners." });

  const { id: artisan } = (await call(a, "GET", "/me")).profile;
  const order = (body) => call(c, "POST", "/orders", { client_key: crypto.randomUUID(), ...body }).then((made) => made.id);
  const own = { artisan_id: artisan, chart_id: chartId, budget_inr: 18000, deadline_days: 30 };
  const move = async (id, steps, photo) => {
    for (let at = 1; at < steps.length; at++) {
      await call(a, "POST", `/orders/${id}/progress`, {
        seen_status: steps[at - 1], status: steps[at], note: steps[at] === "weaving" ? "आधा काम हो गया" : "", ...(photo && steps[at] === "weaving" && { photo_id: await picture(a, photo) }),
      });
    }
  };
  const fresh = await order(own);
  const quoted = await order({ ...own, budget_inr: 20000 });
  await call(a, "POST", `/orders/${quoted}/quote`, { price_inr: 21000, days: 35, seen_version: 0 });
  await call(c, "POST", `/orders/${quoted}/messages`, { client_key: crypto.randomUUID(), body: "Can it be a little cheaper?", kind: "change", price_inr: 19000, days: 35 });
  const making = await order(own);
  await call(a, "POST", `/orders/${making}/quote`, { price_inr: 19000, days: 30, seen_version: 0 });
  await call(c, "POST", `/orders/${making}/accept`, { version: 1 });
  await move(making, ["accepted", "materials", "weaving"], "taj_pietra_dura.jpg");
  const done = await order({ product_id: products[0] });
  await call(a, "POST", `/orders/${done}/confirm`);
  await move(done, ["accepted", "ready", "completed"]); // a ready-made product is not woven again
  await call(c, "POST", `/orders/${done}/review`, { rating: 5, body: "Sample review: lovely colours." });
  await call(c, "PUT", `/favourites/${artisan}`);
  return { artisanId: artisan, products, workshops, orders: { fresh, quoted, making, done } };
}
