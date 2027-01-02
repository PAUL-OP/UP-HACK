// Runs the browser tests for the artisan screens. How to use it: README.md
//
// --live      use the real Sarvam service and the key in backend/.env
// --serve     no tests: keep the app running, to try it by hand or on a phone
// --no-build  reuse the last build
// --market    the marketplace, with a real local database (needs KALASETU_LOCAL_DB)
// --pwa       the installable app and all layouts, with the same database and sample data
// --shops     the sample shops: pictures, search, orders, and that seeding twice adds nothing
// --demo      no tests: the marketplace with sample people and orders, to try it by hand
//
// It starts a small stand-in for Sarvam, the real backend, and a copy of
// the team's real Next.js app outside the repo. Nothing is written into the repo.

import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { addShops, DEMO, seed } from "./demo.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const frontend = join(here, "../../..");
const backend = process.env.BACKEND_DIR || join(frontend, "../backend");
const app = process.env.TEST_APP_DIR || join(tmpdir(), "kalasetu-browser-tests");
const windows = process.platform === "win32";
const python = process.env.PYTHON || join(backend, windows ? ".venv/Scripts/python.exe" : ".venv/bin/python");
const live = process.argv.includes("--live");
const demo = process.argv.includes("--demo");
const pwa = process.argv.includes("--pwa");
const shops = process.argv.includes("--shops");
const market = demo || pwa || shops || process.argv.includes("--market");
const offset = Number(process.env.PORT_OFFSET || 0); // for a second run next to a first one
const PORT = { sarvam: 8124 + offset, backend: 8123 + offset, real: 3123 + offset, sample: 3124 + offset, ...(market && { stack: 8500 + offset, database: 8501 + offset, tables: 8502 + offset }) };

function must(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.status !== 0) {
    console.error(`Stopped: ${command} ${args.join(" ")} failed.`);
    process.exit(1);
  }
}

// An old server on one of our ports would be tested instead of the new code.
for (const port of Object.values(PORT)) {
  const used = await new Promise((resolve) => {
    const socket = connect(port, "localhost");
    socket.on("connect", () => { socket.destroy(); resolve(true); }).on("error", () => resolve(false));
  });
  if (used) {
    console.error(`Port ${port} is already in use. Stop that program first.`);
    process.exit(1);
  }
}

// The local stand-in for Supabase: a real Postgres with our migrations, made fresh each time.
let stack = null;
const supabase = { url: "", anon: "" };
if (market) {
  const folder = join(backend, "../database/local");
  supabase.url = `http://127.0.0.1:${PORT.stack}`;
  supabase.anon = spawnSync(python, ["-c", "import stack; print(stack.ANON_KEY)"], { cwd: folder, encoding: "utf8" }).stdout.trim();
  // Its input stays open: it stops, and deletes its data, when we end.
  stack = spawn(python, ["stack.py", "--port", String(PORT.stack)], { cwd: folder, stdio: ["pipe", "pipe", "inherit"] });
  await new Promise((resolve, reject) => {
    stack.stdout.on("data", (text) => String(text).includes("READY") && resolve());
    stack.on("exit", () => reject(new Error("The local database did not start. See docs/shivam/marketplace-setup.md")));
  });
}

// ---------- 1. a copy of the team's real app ----------

// A copy, because the tests need two builds and must not touch your own .next.
if (!existsSync(join(frontend, "next.config.ts"))) {
  console.error("There is no Next.js app in frontend/ yet. Merge arihant/frontend first.");
  process.exit(1);
}
if (existsSync(app)) {
  for (const name of readdirSync(app)) {
    if (!name.startsWith("node_modules") && !name.startsWith(".next")) rmSync(join(app, name), { recursive: true, force: true });
  }
}
const skip = /(^|[\\/])(node_modules|\.next|\.env[^\\/]*|browser-tests)([\\/]|$)/;
cpSync(frontend, app, { recursive: true, filter: (path) => !skip.test(relative(frontend, path)) });
renameSync(join(app, "next.config.ts"), join(app, "team.config.ts"));
writeFileSync(join(app, "next.config.ts"),
  'import team from "./team.config";\nexport default { ...team, distDir: process.env.DIST || ".next" };\n');
const lock = readFileSync(join(app, "package-lock.json"), "utf8");
const installed = join(app, "node_modules/.kalasetu-lock");
if (!existsSync(installed) || readFileSync(installed, "utf8") !== lock) {
  must("npm", ["ci", "--no-audit", "--no-fund"], { cwd: app, shell: windows });
  must("npm", ["install", "--no-save", "--no-audit", "--no-fund", "axe-core@4", "playwright-core@1"], { cwd: app, shell: windows });
  writeFileSync(installed, lock);
}

const next = [join(app, "node_modules/next/dist/bin/next")];
const builds = {
  real: {
    DIST: market ? ".next-market" : ".next-real", NEXT_PUBLIC_API_URL: `http://localhost:${PORT.backend}`,
    ...(market && { NEXT_PUBLIC_SUPABASE_URL: supabase.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: supabase.anon }),
  },
  ...(live || market ? {} : { sample: { DIST: ".next-sample", NEXT_PUBLIC_USE_MOCKS: "true" } }), // no live test uses it
};
if (!process.argv.includes("--no-build")) {
  for (const env of Object.values(builds)) {
    const build = [process.execPath, [...next, "build"], { cwd: app, env: { ...process.env, ...env } }]; // includes the type check
    // Google Fonts sometimes sends an address Next.js cannot read, so try once more.
    if (spawnSync(build[0], build[1], { stdio: "inherit", ...build[2] }).status !== 0) must(...build);
  }
}

// ---------- 2. a stand-in for Sarvam (no real speech is understood here) ----------

const say = { transcript: "", fail: false };
const calls = [];

/** One second of a quiet tone, so the Listen button has something to play. */
function tone() {
  const samples = 8000;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + samples * 2, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) wav.writeInt16LE(Math.sin(i / 3) * 3000, 44 + i * 2);
  return wav.toString("base64");
}

const sarvam = createServer((request, response) => {
  const parts = [];
  request.on("data", (part) => parts.push(part));
  request.on("end", () => {
    const body = Buffer.concat(parts);
    const reply = (status, data) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(data));
    };
    if (request.url === "/control") {
      Object.assign(say, JSON.parse(body));
      return reply(200, {});
    }
    if (request.url === "/calls") return reply(200, calls);
    if (say.fail) return reply(429, {});
    if (request.url === "/text-to-speech") {
      calls.push({ spoken: JSON.parse(body).text });
      return reply(200, { audios: [tone()] });
    }
    calls.push({ recordingBytes: body.length, webm: body.includes(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) });
    return reply(200, { transcript: say.transcript });
  });
}).listen(PORT.sarvam, "127.0.0.1");

// ---------- 3. the real backend and the built screens ----------

const data = mkdtempSync(join(tmpdir(), "kalasetu-orders-"));
const startBackend = `
import sys, pathlib
sys.path.insert(0, sys.argv[1])
live = "--live" in sys.argv
if live:
    from dotenv import load_dotenv
    load_dotenv(sys.argv[3])
from app.config import settings
settings.supabase_url = settings.supabase_key = settings.gemini_api_key = ""
settings.supabase_url, settings.supabase_anon_key = "${supabase.url}", "${supabase.anon}"
from app.voice import sarvam
if live and not settings.sarvam_api_key:
    sys.exit("NOT TESTED: SARVAM_API_KEY is empty in backend/.env")
if not live:
    settings.sarvam_api_key = "test"
    sarvam.BASE_URL = "http://127.0.0.1:${PORT.sarvam}"
from app.orders import store
data = pathlib.Path(sys.argv[2])
store.DATA_FILE = data / "orders.json"
from app.chart import storage as charts
from app.motif import storage as motifs
charts.DATA_DIR, motifs.DATA_DIR = data / "charts", data / "motifs"
import uvicorn
from app.main import app
uvicorn.run(app, port=${PORT.backend}, log_level="warning")
`;
if (!existsSync(join(backend, "app/orders/store.py"))) {
  console.error("This backend has no orders API yet. Merge pranjal/motif first.");
  process.exit(1);
}
const running = [
  spawn(python, ["-c", startBackend, backend, data, join(frontend, "../backend/.env"), ...process.argv.slice(2)], {
    stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, FRONTEND_URL: `http://localhost:${PORT.real}` },
  }),
  ...Object.keys(builds).map((name) => spawn(process.execPath, [...next, "start", "-p", String(PORT[name])], {
    cwd: app, stdio: "ignore", env: { ...process.env, ...builds[name] },
  })),
];
let stopping = false;
const stop = async () => {
  stopping = true;
  running.forEach((child) => child.kill());
  sarvam.close();
  if (stack && stack.exitCode === null) { // wait: Windows ends it together with us, before its database has stopped
    stack.stdin.end();
    await Promise.race([new Promise((resolve) => stack.on("exit", resolve)), new Promise((resolve) => setTimeout(resolve, 15_000))]);
  }
  rmSync(data, { recursive: true, force: true });
};

for (const child of running) {
  const ended = async () => {
    if (stopping) return;
    console.error("Stopped: the backend or a screen server did not start, or ended by itself.");
    await stop();
    process.exit(1);
  };
  child.on("exit", ended).on("error", ended);
}
process.on("SIGINT", async () => { await stop(); process.exit(130); });

async function ready(url) {
  for (let i = 0; i < 80; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await stop();
  console.error(`${url} did not start.`);
  process.exit(1);
}
await Promise.all([
  ready(`http://localhost:${PORT.backend}/health`), ready(`http://localhost:${PORT.real}/artisan`),
  ...(live || market ? [] : [ready(`http://localhost:${PORT.sample}/artisan`)]),
]);

// ---------- 4. the tests, or a running app ----------

// Orders need a real chart. This one is made from a motif in the repo.
const photo = new FormData();
photo.append("image", new Blob([readFileSync(join(backend, "app/motif/saved/sample_taj_pietra_dura.png"))]), "motif.png");
const api = (path, init) => fetch(`http://localhost:${PORT.backend}/api/${path}`, { method: "POST", ...init }).then((r) => r.json());
const asJson = (body) => ({ headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const { design_id } = await api("motif", { body: photo });
const { chart_id } = await api("chart", asJson({ design_id, width_ft: 5, length_ft: 7, knots_per_inch: 8, max_colours: 5 }));
if (!chart_id) {
  console.error("Stopped: the backend made no chart.");
  await stop();
  process.exit(1);
}

// The backend takes JPG and PNG only, as from a phone. In the repo the pictures are WebP, which is half the size.
const toJpeg = `
import sys, pathlib, cv2
for file in pathlib.Path(sys.argv[1]).glob("*.webp"):
    cv2.imwrite(str(pathlib.Path(sys.argv[2]) / (file.stem + ".jpg")), cv2.imread(str(file)), [cv2.IMWRITE_JPEG_QUALITY, 92])
`;
const place = { api: `http://localhost:${PORT.backend}`, stack: supabase.url, anon: supabase.anon, photos: data };
const sample = demo || pwa || shops
  ? await Promise.resolve(must(python, ["-c", toJpeg, join(here, "demo-photos"), data]))
      .then(() => seed({ ...place, chartId: chart_id }))
      .then(async (made) => (shops ? { ...made, again: await addShops(place) } : made))
      .catch(async (error) => {
        console.error(`Stopped: ${error.message}`);
        await stop(); // or the database would go on running
        process.exit(1);
      })
  : null;

if (demo) {
  const at = `http://localhost:${PORT.real}`;
  console.log(`\nReady. Everything here is sample data on this computer, and it is deleted when you stop.
  Customer side  ${at}/           ${DEMO.customer}   password: ${DEMO.password}
  Artisan side   ${at}/artisan    ${DEMO.artisan}    password: ${DEMO.password}
  Sign in at     ${at}/account    Use two browsers, or one normal and one private window.
  Shops (same password)
${[{ id: sample.artisanId, email: DEMO.artisan }, ...Object.values(sample.shops)].map((shop) => `    ${shop.email.padEnd(24)} ${at}/market/artisans/${shop.id}`).join("\n")}
  Voice: ${live ? "real Sarvam" : "a stand-in that understands no speech (add --live for real Sarvam)"}
Press Ctrl+C to stop.`);
  if (process.env.SEED_FILE) writeFileSync(process.env.SEED_FILE, JSON.stringify({ ...DEMO, ...sample }));
  await new Promise(() => {});
}

if (process.argv.includes("--serve")) {
  await api("orders", asJson({ chart_id, budget_inr: 18000, deadline_days: 30 }));
  console.log(`\nOpen http://localhost:${PORT.real}/artisan (one test order, ${live ? "real Sarvam" : "no real speech"}).`);
  console.log("Press Ctrl+C to stop. The test orders are deleted then.");
  await new Promise(() => {});
}

const file = pwa ? "pwa.browser.mjs" : shops ? "shops.browser.mjs" : live ? "live.browser.mjs" : market ? "market.browser.mjs" : "artisan.browser.mjs";
cpSync(join(here, file), join(app, file)); // next to its packages
const tests = spawn(process.execPath, [file], { cwd: app, stdio: "inherit", env: { ...process.env, CHART_ID: chart_id, SEED: JSON.stringify({ ...DEMO, ...sample }), PHOTO: join(backend, "app/motif/saved/sample_taj_pietra_dura.png") } });
tests.on("exit", async (code) => {
  await stop();
  process.exit(code ?? 1);
});
