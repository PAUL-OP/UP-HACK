// Runs the browser tests for the artisan screens. How to use it: README.md
//
// --live      use the real Sarvam service and the key in backend/.env
// --serve     no tests: keep the app running, to try it by hand or on a phone
// --no-build  reuse the last build
//
// It starts a small stand-in for Sarvam, the real backend, and the screens in
// a throwaway Next.js app outside the repo. Nothing is written into the repo.

import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const frontend = join(here, "../../..");
const backend = process.env.BACKEND_DIR || join(frontend, "../backend");
const app = process.env.TEST_APP_DIR || join(tmpdir(), "kalasetu-browser-tests");
const windows = process.platform === "win32";
const python = process.env.PYTHON || join(backend, windows ? ".venv/Scripts/python.exe" : ".venv/bin/python");
const live = process.argv.includes("--live");
const PORT = { sarvam: 8124, backend: 8123, real: 3123, sample: 3124 };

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

// ---------- 1. the throwaway app ----------

function write(name, text) {
  mkdirSync(join(app, name, ".."), { recursive: true });
  writeFileSync(join(app, name), text);
}

write("package.json", JSON.stringify({
  name: "kalasetu-browser-tests",
  private: true,
  dependencies: { next: "16.5.3", react: "19.3.1", "react-dom": "19.3.1" },
  devDependencies: {
    "@tailwindcss/postcss": "4.3.3", "@types/node": "^20", "@types/react": "^19", "@types/react-dom": "^19",
    "axe-core": "^4.10.0", "playwright-core": "^1.66.1", tailwindcss: "4.3.3", typescript: "^5",
  },
}, null, 2));
write("next.config.mjs", "export default { distDir: process.env.DIST || '.next', cacheComponents: true };\n");
write("postcss.config.mjs", 'export default { plugins: { "@tailwindcss/postcss": {} } };\n');
write("app/globals.css", '@import "tailwindcss";\n');
write("app/layout.tsx", `import "./globals.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="hi"><body>{children}</body></html>;
}
`);
for (const [from, to] of [["app/artisan", "app/artisan"], ["components/voice", "components/voice"], ["messages", "messages"]]) {
  rmSync(join(app, to), { recursive: true, force: true });
  cpSync(join(frontend, from), join(app, to), { recursive: true, filter: (path) => !path.includes("browser-tests") });
}
if (!existsSync(join(app, "node_modules/axe-core"))) must("npm", ["install", "--no-audit", "--no-fund"], { cwd: app, shell: windows });

const next = [join(app, "node_modules/next/dist/bin/next")];
const builds = {
  real: { DIST: ".next-real", NEXT_PUBLIC_API_URL: `http://localhost:${PORT.backend}` },
  sample: { DIST: ".next-sample", NEXT_PUBLIC_USE_MOCKS: "true" },
};
if (!process.argv.includes("--no-build")) {
  for (const env of Object.values(builds)) {
    must(process.execPath, [...next, "build"], { cwd: app, env: { ...process.env, ...env } }); // includes the type check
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
settings.supabase_url = settings.supabase_key = ""
from app.voice import sarvam
if live and not settings.sarvam_api_key:
    sys.exit("NOT TESTED: SARVAM_API_KEY is empty in backend/.env")
if not live:
    settings.sarvam_api_key = "test"
    sarvam.BASE_URL = "http://127.0.0.1:${PORT.sarvam}"
from app.orders import store
store.DATA_FILE = pathlib.Path(sys.argv[2]) / "orders.json"
if "--no-lock" not in sys.argv:
    # The local order file loses orders that are saved together, and these tests
    # run side by side. Remove this when store.py has its own lock.
    import threading
    lock = threading.RLock()
    def locked(function):
        def run(*args):
            with lock:
                return function(*args)
        return run
    for name in ("save_order", "get_order", "list_orders"):
        setattr(store, name, locked(getattr(store, name)))
import uvicorn
from app.main import app
uvicorn.run(app, port=${PORT.backend}, log_level="warning")
`;
if (!existsSync(join(backend, "app/orders/store.py"))) {
  console.error("This backend has no orders API yet. Set BACKEND_DIR to one that has pranjal/motif merged (see README.md).");
  process.exit(1);
}
const running = [
  spawn(python, ["-c", startBackend, backend, data, join(frontend, "../backend/.env"), ...process.argv.slice(2)], {
    stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, FRONTEND_URL: `http://localhost:${PORT.real}` },
  }),
  ...["real", "sample"].map((name) => spawn(process.execPath, [...next, "start", "-p", String(PORT[name])], {
    cwd: app, stdio: "ignore", env: { ...process.env, ...builds[name] },
  })),
];
let stopping = false;
const stop = () => {
  stopping = true;
  running.forEach((child) => child.kill());
  sarvam.close();
  rmSync(data, { recursive: true, force: true });
};

for (const child of running) {
  const ended = () => {
    if (stopping) return;
    console.error("Stopped: the backend or a screen server did not start, or ended by itself.");
    stop();
    process.exit(1);
  };
  child.on("exit", ended).on("error", ended);
}
process.on("SIGINT", () => { stop(); process.exit(130); });

async function ready(url) {
  for (let i = 0; i < 80; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  stop();
  console.error(`${url} did not start.`);
  process.exit(1);
}
await Promise.all([
  ready(`http://localhost:${PORT.backend}/health`), ready(`http://localhost:${PORT.real}/artisan`),
  ready(`http://localhost:${PORT.sample}/artisan`),
]);

// ---------- 4. the tests, or a running app ----------

if (process.argv.includes("--serve")) {
  const order = { chart_id: "test", budget_inr: 18000, deadline_days: 30 };
  await fetch(`http://localhost:${PORT.backend}/api/orders`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(order),
  });
  console.log(`\nOpen http://localhost:${PORT.real}/artisan (one test order, ${live ? "real Sarvam" : "no real speech"}).`);
  console.log("Press Ctrl+C to stop. The test orders are deleted then.");
  await new Promise(() => {});
}

const file = live ? "live.browser.mjs" : "artisan.browser.mjs";
cpSync(join(here, file), join(app, file)); // next to its packages
const tests = spawn(process.execPath, [file], { cwd: app, stdio: "inherit" });
tests.on("exit", (code) => {
  stop();
  process.exit(code ?? 1);
});
