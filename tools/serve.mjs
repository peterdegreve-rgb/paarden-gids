import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { createGzip } from "node:zlib";
import { videoRangePlan } from "../src/shell.js";

const root = join(import.meta.dirname, "..");
const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = decodeURIComponent(url.pathname);
    if (pathname.includes("\0") || pathname.split("/").includes("..")) {
      res.writeHead(400);
      res.end();
      return;
    }
    const file = await resolve(pathname);
    if (!file) {
      const html = join(root, "index.html");
      await send(req, res, html, "text/html; charset=utf-8");
      return;
    }
    await send(req, res, file.path, types[extname(file.path)] || "application/octet-stream");
  } catch {
    res.writeHead(500);
    res.end();
  }
});

async function resolve(pathname) {
  const relative = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "");
  const full = join(root, relative);
  try {
    const info = await stat(full);
    if (info.isDirectory()) {
      const index = join(full, "index.html");
      await stat(index);
      return { path: index };
    }
    return { path: full };
  } catch {
    return null;
  }
}

function cacheControl(path) {
  const ext = extname(path);
  if ([".jpg", ".jpeg", ".png", ".svg", ".woff2", ".webp", ".avif", ".mp4", ".webm"].includes(ext)) return "public, max-age=604800";
  return "no-cache";
}

const COMPRESS = new Set([".html", ".js", ".css", ".json", ".svg", ".webmanifest", ".txt"]);

function wantsGzip(req, path) {
  if (req.headers.range) return false;
  if (!COMPRESS.has(extname(path))) return false;
  return String(req.headers["accept-encoding"] || "").includes("gzip");
}

async function send(req, res, path, type) {
  const info = await stat(path);
  const range = req.headers.range;
  if (range && type.startsWith("video/")) {
    const plan = videoRangePlan(info.size, range);
    if (plan.status === 416) {
      res.writeHead(416, { "Content-Range": `bytes */${info.size}`, "Accept-Ranges": "bytes" });
      res.end();
      return;
    }
    const status = plan.status === 206 ? 206 : 200;
    const headers = {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Content-Length": plan.end - plan.start + 1,
      "Cache-Control": cacheControl(path),
    };
    if (status === 206) headers["Content-Range"] = `bytes ${plan.start}-${plan.end}/${plan.total}`;
    res.writeHead(status, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(path, { start: plan.start, end: plan.end }).pipe(res);
    return;
  }
  if (wantsGzip(req, path)) {
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Encoding": "gzip",
      "Vary": "Accept-Encoding",
      "Cache-Control": cacheControl(path),
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(path).pipe(createGzip()).pipe(res);
    return;
  }
  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": info.size,
    "Accept-Ranges": "bytes",
    "Cache-Control": cacheControl(path),
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(path).pipe(res);
}

server.listen(port, "127.0.0.1", () => {
  console.log(`http://127.0.0.1:${port}`);
});
