// Sample people, products and orders for "run.mjs --demo" and "--pwa". Only for the local database:
// it is made fresh each time and deleted at the end. Every name says that it is a sample.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { CLOSE_UPS, SHOPS } from "./demo-catalogue.mjs";

export const DEMO = {
  password: "demo-only-local",
  artisan: "artisan@demo.example",
  customer: "customer@demo.example",
};

const day = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** photos: a folder with the pictures of demo-photos/ as JPEG files. */
function tools({ api, stack, anon, photos }) {
  for (const address of [api, stack]) { // invented people must never reach the real site
    if (!["localhost", "127.0.0.1"].includes(new URL(address).hostname)) throw new Error("demo data is only for the local database");
  }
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
    const enter = (path) => fetch(`${stack}/auth/v1/${path}`, {
      method: "POST", headers: { apikey: anon, "content-type": "application/json" }, body: JSON.stringify({ email, password: DEMO.password }),
    }).then((reply) => reply.json());
    const token = (await enter("signup")).access_token ?? (await enter("token?grant_type=password")).access_token;
    if (!(await call(token, "GET", "/me")).profile) await call(token, "POST", "/me", { role, name, city });
    return token;
  };
  const picture = async (token, file, product) => {
    const form = new FormData();
    form.append("image", new Blob([readFileSync(join(photos, file))]), file);
    if (product) form.append("product_id", product);
    return (await call(token, "POST", "/images", form)).id;
  };
  /** The picture of a product, with its close-ups. */
  const carpet = async (token, key, product) => {
    for (const part of CLOSE_UPS) await picture(token, `${key}${part}.jpg`, product);
  };
  return { call, person, picture, carpet };
}

/** The shops of demo-catalogue.mjs. Gives their ids: { sunita: { id, email, products: { ... } } } */
export async function addShops(options) {
  const { call, person, picture, carpet } = tools(options);
  /** One shop of the catalogue. Whatever is there already is left alone, so a second run changes nothing. */
  const openShop = async (shop) => {
    const token = await person(shop.email, "artisan", `${shop.person} (sample)`, shop.district);
    const me = (await call(token, "GET", "/me")).profile.id;
    const now = (await call(token, "GET", `/artisans/${me}`)).shop;
    await call(token, "PUT", "/shop", {
      name: `${shop.person} · ${shop.shop} (sample)`, place: shop.place, district: shop.district, experience_years: shop.experience_years,
      craft: shop.craft, skills: shop.skills, custom: shop.custom, workshop: shop.workshop, apprentice: shop.apprentice, published: true,
      photo_id: now.photo_id ?? await picture(token, `portrait-${shop.key}.jpg`),
      story: `${shop.story}\n${shop.hindi}\n\nLanguages: ${shop.languages}\n\nThis is a sample shop. This person is not real, and the pictures were made with AI.`,
    });
    const there = new Map((await call(token, "GET", "/my/products")).map((product) => [product.name, product.id]));
    if (!there.has(shop.atWork.name)) {
      const { id } = await call(token, "POST", "/my/products", {
        name: shop.atWork.name, description: `${shop.atWork.text}\n\nNot for sale. Sample: the picture was made with AI.`,
        craft: shop.craft, material: "mixed", kind: "past_work", status: "published",
      });
      await picture(token, `workshop-${shop.key}.jpg`, id);
    }
    const products = {};
    for (const { key, text, hindi, featured = false, custom = false, ...facts } of shop.products) {
      products[key] = there.get(facts.name);
      if (products[key]) continue;
      ({ id: products[key] } = await call(token, "POST", "/my/products", {
        ...facts, craft: shop.craft, featured, custom, status: "published", description: `${text}\n${hindi}\n\nSample product. The pictures were made with AI.`,
      }));
      await carpet(token, key, products[key]);
    }
    const planned = new Set((await call(token, "GET", "/my/workshops")).map((workshop) => workshop.title));
    for (const { title, text, in: start, last, ...facts } of shop.workshops ?? []) {
      const name = `${title} (sample)`;
      if (!planned.has(name)) await call(token, "POST", "/my/workshops", { ...facts, title: name, description: text, craft: shop.craft, place: shop.place, starts_on: day(start), ends_on: day(start + last), status: "published" });
    }
    return [shop.key, { id: me, email: shop.email, products }];
  };
  return Object.fromEntries(await Promise.all(SHOPS.map(openShop)));
}

export async function seed({ chartId, ...options }) {
  const { call, person, picture, carpet } = tools(options);
  const a = await person(DEMO.artisan, "artisan", "रामलाल (नमूना)", "भदोही");
  const c = await person(DEMO.customer, "customer", "Asha (sample)", "Lucknow");
  const shop = {
    name: "रामलाल (नमूना)", place: "औराई", district: "भदोही", experience_years: 35, craft: "knotted", skills: "हाथ की गाँठ, फूल-जाली और बेल-बूटे, रंगाई",
    story: "हमारे परिवार में तीन पीढ़ियों से कालीन बुने जाते हैं। मैंने गाँठ लगाना अपने पिता से सीखा, और अब सिखाता भी हूँ।\n\nभाषाएँ: हिन्दी, भोजपुरी\n\nयह एक नमूना दुकान है। यह व्यक्ति असली नहीं है और तस्वीरें AI से बनी हैं।", custom: true, workshop: true, apprentice: true, published: true,
    photo_id: await picture(a, "portrait-ramlal.jpg"),
  };
  await call(a, "PUT", "/shop", shop);
  const products = [];
  for (const [name, key, text, facts] of [
    ["ताज जाली कालीन (नमूना)", "ramlal-jali", "गहरे हरे रंग पर सुनहरी जाली, और हर खाने में फूल। हाथ से गाँठा हुआ ऊनी कालीन।",
      { kind: "ready", price_inr: 15000, stock: 5, featured: true, width_ft: 3, length_ft: 4 }],
    ["पच्चीकारी कालीन (नमूना)", "ramlal-inlay", "क्रीम रंग पर सुनहरे बेल-बूटे, जैसे संगमरमर पर पच्चीकारी। हाथ से गाँठा हुआ ऊनी कालीन।",
      { kind: "made_to_order", price_inr: 24000, completion_days: 45, custom: true, width_ft: 5, length_ft: 7 }],
  ]) {
    const { id } = await call(a, "POST", "/my/products", {
      name, description: `${text}\n\nनमूना सामान। तस्वीरें AI से बनी हैं।`, craft: "knotted", material: "wool", status: "published", ...facts,
    });
    await carpet(a, key, id);
    products.push(id);
  }
  const { id: atWork } = await call(a, "POST", "/my/products", {
    name: "करघे पर काम (नमूना)", description: "हमारे करघे पर एक कालीन बन रहा है।\n\nबिक्री के लिए नहीं। तस्वीर AI से बनी है।", craft: "knotted", material: "wool", kind: "past_work", status: "published",
  });
  await picture(a, "workshop-ramlal.jpg", atWork);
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
  await move(making, ["accepted", "materials", "weaving"], "workshop-ramlal.jpg");
  const done = await order({ product_id: products[0] });
  await call(a, "POST", `/orders/${done}/confirm`);
  await move(done, ["accepted", "ready", "completed"]); // a ready-made product is not woven again
  await call(c, "POST", `/orders/${done}/review`, { rating: 5, body: "Sample review: lovely colours." });
  await call(c, "PUT", `/favourites/${artisan}`);
  const shops = await addShops(options);
  return { artisanId: artisan, shops, products, workshops, orders: { fresh, quoted, making, done } };
}
