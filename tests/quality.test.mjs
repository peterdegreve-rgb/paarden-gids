import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { request } from "node:http";
import { gunzipSync } from "node:zlib";
import { CACHE_NAME, MAIN_SWIPE, offlineLoadMessage, shellCopy, swipeTarget } from "../src/shell.js";
import { renderPage } from "../src/render.js";
import site from "../content/site.json" with { type: "json" };

const empty = { q: "", ras: "", streek: "", grootte: "", gebruik: "", kleur: "", karakter: "" };

function state(over = {}) {
  return {
    site,
    path: "/",
    filters: { ...empty },
    saved: [],
    answers: {},
    compare: [],
    englishNames: false,
    gaitId: "stap",
    gaitStep: 0,
    bodyId: "oog",
    videoOn: false,
    quizIndex: 0,
    notice: "",
    ...over,
  };
}

test("a sideways swipe moves between the main tabs and does not trap the child", () => {
  assert.deepEqual(MAIN_SWIPE, ["/", "/rassen", "/kaart", "/vergelijk", "/favorieten"]);
  assert.equal(swipeTarget("/", -90, 10), "/rassen");
  assert.equal(swipeTarget("/rassen", 90, 8), "/");
  assert.equal(swipeTarget("/kaart", -100, 12), "/vergelijk");
  assert.equal(swipeTarget("/favorieten", -100, 4), null);
  assert.equal(swipeTarget("/", 90, 4), null);
  assert.equal(swipeTarget("/", -90, 80), null);
  assert.equal(swipeTarget("/", -40, 4), null);
  assert.equal(swipeTarget("/rassen", -90, 6, { blocked: true }), null);
  assert.equal(swipeTarget("/kaart", -90, 6, { edge: true }), null);
  assert.equal(swipeTarget("/lichaam", -90, 6), null);
  assert.equal(swipeTarget("", -90, 6), null);
});

test("offline load failures stay calm and in Flemish", async () => {
  assert.match(shellCopy.offlineLoadTitle, /offline niet laden/);
  assert.match(shellCopy.offlineLoad, /blijven lezen/);
  assert.match(shellCopy.offlineLoad, /opnieuw/);
  assert.equal(offlineLoadMessage(false).includes(shellCopy.offlineLoadTitle), true);
  assert.equal(offlineLoadMessage(true).includes(shellCopy.pageFailTitle), true);
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(CACHE_NAME, "paarden-gids-shell-v9");
  assert.match(sw, /paarden-gids-shell-v9/);
  assert.match(sw, /shellCopy\.offlineLoad/);
  assert.match(sw, /offlineDocument/);
  assert.match(app, /offlineLoadTitle/);
  assert.match(app, /swipeTarget/);
  assert.match(app, /scheduleWarmCache/);
  assert.match(html, /max-width: 38rem/);
  assert.equal(html.includes('class="boot-fallback"'), false);
  const rassen = renderPage(state({ path: "/rassen" }));
  assert.match(rassen, /herkomst-ardenner/);
});

async function withServer(fn) {
  const port = 4193;
  const child = spawn(process.execPath, ["tools/serve.mjs"], {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    const origin = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 40; i += 1) {
      try {
        const ping = await fetch(`${origin}/`);
        if (ping.ok) break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    await fn(origin);
  } finally {
    child.kill("SIGKILL");
  }
}

test("the local server keeps routes, MIME types, gzip and meadow ranges", async () => {
  await withServer(async (origin) => {
    const home = await fetch(`${origin}/`);
    assert.equal(home.status, 200);
    assert.match(home.headers.get("content-type"), /text\/html/);

    const rassen = await fetch(`${origin}/rassen`);
    assert.equal(rassen.status, 200);
    assert.match(await rassen.text(), /Alles over paarden/);

    const kaart = await fetch(`${origin}/kaart`);
    assert.equal(kaart.status, 200);
    const lichaam = await fetch(`${origin}/lichaam`);
    assert.equal(lichaam.status, 200);

    const avif = await fetch(`${origin}/horses/weide.avif`);
    assert.equal(avif.headers.get("content-type"), "image/avif");
    const webm = await fetch(`${origin}/horses/weide.webm`);
    assert.equal(webm.headers.get("content-type"), "video/webm");
    const manifest = await fetch(`${origin}/manifest.webmanifest`);
    assert.equal(manifest.headers.get("content-type"), "application/manifest+json");

    const range = await fetch(`${origin}/horses/weide.mp4`, { headers: { Range: "bytes=0-99" } });
    assert.equal(range.status, 206);
    assert.equal(range.headers.get("content-type"), "video/mp4");
    assert.match(range.headers.get("content-range"), /^bytes 0-99\//);
    assert.equal((await range.arrayBuffer()).byteLength, 100);

    const gz = await new Promise((resolve, reject) => {
      const req = request(`${origin}/content/site.json`, { headers: { "Accept-Encoding": "gzip" } }, (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => resolve({ headers: res.headers, body: Buffer.concat(chunks) }));
      });
      req.on("error", reject);
      req.end();
    });
    assert.equal(gz.headers["content-encoding"], "gzip");
    const parsed = JSON.parse(gunzipSync(gz.body).toString("utf8"));
    assert.equal(parsed.breeds.length, 44);
  });
});
