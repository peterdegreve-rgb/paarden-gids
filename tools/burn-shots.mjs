// Headless tablet shots of the local shell. Does not deploy and does not touch the live site.
import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(root, "docs/burn-2026-12-02");
const port = 4187;
const origin = `http://127.0.0.1:${port}`;
const savedRecord = JSON.stringify({ state: { saved: ["fjord", "haflinger"], answers: {} }, version: 0 });
const compareRecord = JSON.stringify(["fjord", "haflinger"]);

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".mp4": "video/mp4",
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function serve() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", origin);
      const pathname = decodeURIComponent(url.pathname);
      const relative = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "");
      let full = join(root, relative);
      try {
        const info = await stat(full);
        if (info.isDirectory()) full = join(full, "index.html");
        await stat(full);
      } catch {
        full = join(root, "index.html");
      }
      const info = await stat(full);
      res.writeHead(200, {
        "Content-Type": types[extname(full)] || "application/octet-stream",
        "Content-Length": info.size,
        "Cache-Control": "no-cache",
      });
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      createReadStream(full).pipe(res);
    } catch {
      res.writeHead(500);
      res.end();
    }
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

function launchChrome(userDir) {
  return spawn(
    "google-chrome",
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-first-run",
      `--user-data-dir=${userDir}`,
      "--remote-debugging-port=9222",
      "--window-size=1280,800",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
}

async function debuggerVersion() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const response = await fetch("http://127.0.0.1:9222/json/version");
      if (response.ok) return response.json();
    } catch {
      /* chrome is still starting */
    }
    await sleep(150);
  }
  throw new Error("Chrome debugging port did not open.");
}

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject, timer } = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(timer);
      if (message.error) reject(new Error(`${message.error.message || JSON.stringify(message.error)}`));
      else resolve(message.result ?? {});
      return;
    }
    if (message.method) {
      for (const listener of listeners) listener(message);
    }
  });
  const ready = new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", () => reject(new Error("websocket failed")), { once: true });
  });
  return {
    ready,
    on(listener) {
      listeners.push(listener);
    },
    send(method, params = {}, timeout = 20000) {
      const msgId = ++id;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(msgId);
          reject(new Error(`timeout ${method}`));
        }, timeout);
        pending.set(msgId, { resolve, reject, timer });
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    },
    close() {
      ws.close();
    },
  };
}

async function evaluate(page, expression, timeout = 20000) {
  const result = await page.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, timeout);
  if (result.exceptionDetails) {
    const details = result.exceptionDetails;
    const description = details.exception?.description || details.text || JSON.stringify(details);
    throw new Error(description);
  }
  return result.result?.value;
}

async function navigate(page, url) {
  const path = new URL(url).pathname;
  await page.send("Page.navigate", { url });
  for (let i = 0; i < 50; i += 1) {
    const state = await evaluate(page, `({ path: location.pathname, text: document.querySelector("#inhoud")?.innerText || "" })`);
    if (state?.path === path && state.text && !state.text.includes("wordt geopend") && !state.text.includes("kon niet openen")) {
      await evaluate(page, "document.fonts.ready");
      return state.text;
    }
    await sleep(150);
  }
  const fallback = await evaluate(page, "location.pathname + ' ' + document.body.innerText.slice(0, 400)");
  throw new Error(`page did not open ${url}: ${fallback}`);
}

async function setStorage(page, { saved = null, compare = null } = {}) {
  const script = `
    if (${saved === null}) localStorage.removeItem("paarden-gids");
    else localStorage.setItem("paarden-gids", ${JSON.stringify(saved)});
    if (${compare === null}) localStorage.removeItem("paarden-gids-vergelijk");
    else localStorage.setItem("paarden-gids-vergelijk", ${JSON.stringify(compare)});
    "ok";
  `;
  await evaluate(page, script);
}

async function screenshot(page, name) {
  const { data } = await page.send("Page.captureScreenshot", { format: "png" });
  const file = join(outDir, name);
  await writeFile(file, Buffer.from(data, "base64"));
  return file;
}

async function metrics(page, width, height) {
  await page.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
}

const shots = [
  {
    name: "vergelijk-leeg-800x1280.png",
    width: 800,
    height: 1280,
    path: "/vergelijk",
    scroll: "document.querySelector('.empty-go')?.scrollIntoView({block:'center'})",
    check: `{
      const button = document.querySelector(".empty-go");
      const box = button.getBoundingClientRect();
      const select = document.querySelector(".slot select");
      const selectBox = select.getBoundingClientRect();
      return {
        ok: document.body.innerText.includes("Kies twee rassen") && document.body.innerText.includes("Naar de rassen") && box.height >= 44 && selectBox.height >= 44 && document.querySelectorAll("[data-slot]").length === 2 && document.querySelector("#update").hidden,
        button: box.height,
        select: selectBox.height,
        updateHidden: document.querySelector("#update").hidden,
      };
    }`,
  },
  {
    name: "vergelijk-leeg-1280x800.png",
    width: 1280,
    height: 800,
    path: "/vergelijk",
    scroll: "document.querySelector('.empty-go')?.scrollIntoView({block:'center'})",
    check: `{
      const button = document.querySelector(".empty-go");
      const box = button.getBoundingClientRect();
      return { ok: box.height >= 44 && document.body.innerText.includes("Nog te vragen aan Noa"), button: box.height };
    }`,
  },
  {
    name: "vergelijk-fjord-haflinger-800x1280.png",
    width: 800,
    height: 1280,
    path: "/vergelijk",
    saved: null,
    compare: compareRecord,
    scroll: "document.querySelector('.cmp')?.scrollIntoView({block:'start'})",
    check: `{
      const text = document.body.innerText;
      return { ok: text.includes("Fjord") && text.includes("Haflinger") && text.includes("Schofthoogte") && text.includes("Schuif zijwaarts") && document.querySelectorAll("[data-slot]").length === 2, hint: text.includes("Schuif zijwaarts") };
    }`,
  },
  {
    name: "vergelijk-fjord-haflinger-1280x800.png",
    width: 1280,
    height: 800,
    path: "/vergelijk",
    compare: compareRecord,
    scroll: "document.querySelector('.cmp')?.scrollIntoView({block:'start'})",
    check: `{
      const text = document.body.innerText;
      const hint = getComputedStyle(document.querySelector(".cmp-hint")).display;
      return { ok: text.includes("Fjord") && text.includes("Haflinger") && text.includes("Schofthoogte") && hint === "none", hint };
    }`,
  },
  {
    name: "bewaard-leeg-800x1280.png",
    width: 800,
    height: 1280,
    path: "/favorieten",
    scroll: "document.querySelector('.empty-go')?.scrollIntoView({block:'center'})",
    check: `{
      const button = document.querySelector(".empty-go");
      const box = button.getBoundingClientRect();
      return { ok: document.body.innerText.includes("Nog niets bewaard") && box.height >= 44 && box.width >= 44, button: Math.round(box.height) };
    }`,
  },
  {
    name: "bewaard-leeg-1280x800.png",
    width: 1280,
    height: 800,
    path: "/favorieten",
    scroll: "document.querySelector('.empty-go')?.scrollIntoView({block:'center'})",
    check: `{
      const button = document.querySelector(".empty-go");
      const box = button.getBoundingClientRect();
      return { ok: document.body.innerText.includes("Nog niets bewaard") && box.height >= 44, button: Math.round(box.height) };
    }`,
  },
  {
    name: "bewaard-lijst-800x1280.png",
    width: 800,
    height: 1280,
    path: "/favorieten",
    saved: savedRecord,
    scroll: "document.querySelector('.card-actions')?.scrollIntoView({block:'center'})",
    check: `{
      const button = document.querySelector(".card-actions .btn");
      const box = button.getBoundingClientRect();
      const text = document.body.innerText;
      return { ok: text.includes("2 rassen op deze tablet") && text.includes("Fjord") && text.includes("Haflinger") && box.height >= 44, button: Math.round(box.height) };
    }`,
  },
  {
    name: "bewaard-lijst-1280x800.png",
    width: 1280,
    height: 800,
    path: "/favorieten",
    saved: savedRecord,
    scroll: "document.querySelector('.cards')?.scrollIntoView({block:'start'})",
    check: `{
      const cols = getComputedStyle(document.querySelector(".cards")).gridTemplateColumns.split(" ").filter(Boolean).length;
      const button = document.querySelector(".card-actions .btn");
      const box = button.getBoundingClientRect();
      return { ok: cols === 3 && box.height >= 44 && document.body.innerText.includes("2 rassen op deze tablet"), cols, button: Math.round(box.height) };
    }`,
  },
];

async function runShot(page, shot) {
  await metrics(page, shot.width, shot.height);
  await navigate(page, `${origin}/`);
  await setStorage(page, { saved: shot.saved ?? null, compare: shot.compare ?? null });
  await navigate(page, `${origin}${shot.path}`);
  if (shot.scroll) await evaluate(page, shot.scroll);
  await sleep(150);
  const check = await evaluate(page, `(() => { ${shot.check} })()`);
  if (!check?.ok) throw new Error(`${shot.name} failed check ${JSON.stringify(check)}`);
  const file = await screenshot(page, shot.name);
  return { file, check };
}

async function offlineShots(page) {
  await metrics(page, 1280, 800);
  await navigate(page, `${origin}/`);
  await setStorage(page, {});
  const controlled = await evaluate(page, `navigator.serviceWorker.ready.then(async () => {
    const start = Date.now();
    while (!navigator.serviceWorker.controller && Date.now() - start < 20000) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const keys = await caches.keys();
    let hasText = false;
    for (const key of keys) {
      const cache = await caches.open(key);
      if (await cache.match("/content/site.json")) hasText = true;
    }
    return { controller: Boolean(navigator.serviceWorker.controller), hasText, keys };
  })`, 30000);
  if (!controlled?.controller || !controlled.hasText) {
    throw new Error(`service worker did not cache the gids: ${JSON.stringify(controlled)}`);
  }
  await page.send("Network.enable");
  await page.send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await navigate(page, `${origin}/`);
  const onlineFlag = await evaluate(page, "navigator.onLine");
  const home = await evaluate(page, `(() => {
    const text = document.body.innerText;
    const banner = document.querySelector("#offline");
    return {
      text: text.slice(0, 280),
      hidden: banner ? banner.hidden : null,
      banner: banner ? banner.textContent : "",
      mp4: document.body.innerHTML.includes(".mp4"),
      videoNote: text.includes("internet nodig"),
    };
  })()`);
  if (onlineFlag !== false) throw new Error(`navigator.onLine stayed ${onlineFlag}`);
  if (home.hidden !== false || home.mp4 || !home.banner.includes("Je bent offline") || !home.text.includes("Alles over paarden")) {
    throw new Error(`offline home failed ${JSON.stringify(home)}`);
  }
  const videoLink = await evaluate(page, `(() => {
    const link = document.createElement("a");
    link.href = "/horses/ander.mp4";
    link.textContent = "andere opname";
    document.body.append(link);
    link.click();
    link.remove();
    const note = document.querySelector("#link-note");
    return { hidden: note.hidden, text: note.textContent };
  })()`);
  if (videoLink.hidden || !videoLink.text.includes("Die opname heeft internet nodig")) {
    throw new Error(`offline video link failed ${JSON.stringify(videoLink)}`);
  }
  const link = await evaluate(page, `(() => {
    const link = document.createElement("a");
    link.href = "https://example.com/buiten";
    link.textContent = "buiten";
    document.body.append(link);
    link.click();
    link.remove();
    const note = document.querySelector("#link-note");
    return { hidden: note.hidden, text: note.textContent };
  })()`);
  if (link.hidden || !link.text.includes("Die link heeft internet nodig")) {
    throw new Error(`offline link failed ${JSON.stringify(link)}`);
  }
  await screenshot(page, "offline-1280x800.png");
  await metrics(page, 800, 1280);
  await navigate(page, `${origin}/`);
  await evaluate(page, `(() => {
    const link = document.createElement("a");
    link.href = "https://example.com/buiten";
    link.textContent = "buiten";
    document.body.append(link);
    link.click();
    link.remove();
    return "ok";
  })()`);
  const portrait = await evaluate(page, `(() => {
    const banner = document.querySelector("#offline");
    const note = document.querySelector("#link-note");
    return {
      hidden: banner.hidden,
      mp4: document.body.innerHTML.includes(".mp4"),
      title: document.querySelector("h1")?.textContent || "",
      note: note.hidden ? "" : note.textContent,
    };
  })()`);
  if (portrait.hidden !== false || portrait.mp4 || !portrait.title.includes("paarden") || !portrait.note.includes("internet nodig")) {
    throw new Error(`offline portrait failed ${JSON.stringify(portrait)}`);
  }
  await screenshot(page, "offline-800x1280.png");
  return { controlled, home: { banner: home.banner, videoNote: home.videoNote, mp4: home.mp4 }, link };
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const server = await serve();
  const userDir = `/tmp/paarden-chrome-${Date.now()}`;
  const chrome = launchChrome(userDir);
  let page;
  try {
    const version = await debuggerVersion();
    const browser = cdp(version.webSocketDebuggerUrl);
    await browser.ready;
    const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
    const list = await fetch("http://127.0.0.1:9222/json/list").then((response) => response.json());
    const target = list.find((item) => item.id === targetId) || list.find((item) => item.type === "page");
    page = cdp(target.webSocketDebuggerUrl);
    await page.ready;
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    const results = [];
    for (const shot of shots) {
      try {
        results.push({ name: shot.name, ...(await runShot(page, shot)) });
      } catch (error) {
        throw new Error(`${shot.name}: ${error.message}`);
      }
    }
    const offline = await offlineShots(page);
    const summary = { results: results.map(({ name, check }) => ({ name, check })), offline };
    await writeFile(join(outDir, "checks.json"), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    page?.close();
    chrome.kill("SIGKILL");
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
