// shell: true — tablet chrome sentences, not published gids text.
// Strings in src/copy.js stay as they are.

import { compareWord, product } from "./product.js";

export const TEXT_SIZES = ["klein", "gewoon", "groot"];
export const VIDEO_PATH = "/horses/weide.mp4";
export const VIDEO_WEBM = "/horses/weide.webm";
// Bump this when the cached shell files change. The installing worker writes
// only this cache. The previous cache stays until the child opens the update.
export const CACHE_NAME = "paarden-gids-shell-v9";

export const shellCopy = {
  offlineBanner:
    "Je bent offline. De tekst en de foto's op deze tablet blijven. De korte opname niet. Kies Start, Rassen of Bewaard om verder te lezen.",
  offlineBannerSaved:
    "Je bent offline. De tekst, de foto's en de korte opname op deze tablet blijven. Kies Start, Rassen of Bewaard om verder te lezen.",
  onlineAgain: "Je bent weer online. De korte opname kan weer, als je erom vraagt.",
  bootTitle: "De gids kon niet openen.",
  bootOffline:
    "Je bent offline, en de tekst stond nog niet op deze tablet. Ga online en tik daarna op Opnieuw proberen.",
  bootOnline: "De tekst kwam niet door. Tik op Opnieuw proberen.",
  bootNext:
    "Lukt het daarna, dan blijven de bladzijden op deze tablet. De korte opname blijft ook, zodra ze op de tablet staat. Tot dan heeft ze internet nodig.",
  retry: "Opnieuw proberen",
  pageFailTitle: "Deze bladzijde kon niet openen.",
  pageFail: "De rest van de gids staat nog klaar. Ga naar de start, of probeer deze bladzijde opnieuw.",
  offlineLoadTitle: "Dit kon offline niet laden.",
  offlineLoad:
    "De gids heeft dit stuk nog niet op de tablet. De rest die al bewaard is, kun je blijven lezen. Ga later online, open de gids één keer, en probeer het daarna opnieuw.",
  toStart: "Naar de start",
  photoTitle: "Foto niet geladen",
  photoRetry: "Probeer de foto opnieuw",
  emptyRassenNext: "De hele lijst komt terug als de filters leeg zijn.",
  emptySavedNext: "Tik bij een ras op Bewaren. De lijst blijft op deze tablet staan.",
  emptyRegion: "In deze streek staat geen ras. Tik een andere streek, of kies Wereld.",
  emptyMap: "Tik een streek. De rassen uit de gids komen hieronder.",
  emptyMapNext: "Daarna kun je een ras openen.",
  emptyCompareNone: "Kies twee rassen. Op elke kaart staat ook een knop Vergelijk.",
  emptyCompareOne: "Kies nog een tweede ras.",
  emptyCompareNext: "Daarna zie je de feiten naast elkaar.",
  missingBreedNext: "Kies een ras uit de lijst, of ga terug.",
  missingPage: "Deze bladzijde staat niet in de gids. Kies Start, Rassen, Kaart, Vergelijk of Bewaard.",
  videoOffline:
    "Je bent offline. De korte opname heeft internet nodig. De foto blijft staan en de rest van de gids kun je lezen.",
  videoLabel: "Speel de korte opname",
  videoReady: "De korte opname staat klaar. Tik op afspelen in de speler.",
  videoName: "Korte opname van paarden in de weide",
  closeVideo: "Terug naar de foto",
  noscript: "De gids heeft JavaScript nodig. Zet het aan op deze tablet en open de pagina opnieuw.",
  swOffline:
    "Je bent offline, en deze tablet heeft de gids nog niet bewaard. Ga online en open de gids één keer. Daarna blijven de tekst en de foto's hier staan. De korte opname blijft ook, zodra ze op de tablet staat.",
  updateReady: "Er is een nieuwere gids. Tik om hem te openen. Je bewaarde rassen blijven op deze tablet.",
  updateButton: "Open de nieuwere gids",
  linkOffline: "Die link heeft internet nodig. Op deze tablet kun je de gids wel verder lezen.",
  videoFileOffline: "Die opname heeft internet nodig. De tekst en de foto's op deze tablet blijven.",
  videoMissing: "De opname kwam niet door. De foto en de tekst blijven staan.",
  compareHint: "Schuif zijwaarts als de tabel niet op het scherm past.",
  saveFailed: "Bewaren lukte niet. De lijst op deze tablet is vol.",
  writeFailed: "Dat kon niet op deze tablet blijven.",
  updateMissing: "De nieuwere gids is nog niet klaar. Tik zo nog eens.",
};

const WIDE_PHOTOS = new Set([
  "/horses/bayard.jpg",
  "/horses/postkoets.jpg",
  "/horses/renbaan.jpg",
  "/horses/uffington.jpg",
  "/horses/weide.jpg",
]);

export function photoSize(src) {
  const name = String(src).replace(/\.(webp|avif|jpe?g)$/i, ".jpg");
  if (WIDE_PHOTOS.has(name)) return { width: 1792, height: 1008 };
  return { width: 1728, height: 1152 };
}

// Same picture, two widths. The wider file keeps the original pixel size.
export function photoSet(src) {
  const file = String(src);
  const stem = file.replace(/\.jpe?g$/i, "");
  const full = photoSize(file).width;
  const half = Math.round(full / 2 / 2) * 2;
  return { stem, full, half };
}

export function nearestHotspot(points, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const point of points ?? []) {
    const dx = Number(point.x) - Number(x);
    const dy = Number(point.y) - Number(y);
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) continue;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = point.id;
    }
  }
  return best;
}

export function normalizeTextSize(value) {
  return value === "klein" || value === "groot" ? value : "gewoon";
}

export function textSizeStatus(size) {
  if (size === "klein") return "Kleine tekst.";
  if (size === "groot") return "Grote tekst.";
  return "Gewone tekst.";
}

export function rasWord(count) {
  return Number(count) === 1 ? "ras" : "rassen";
}

export function moveIndex(index, length, key) {
  if (!length || length < 1) return null;
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % length;
  if (key === "ArrowLeft" || key === "ArrowUp") return (index - 1 + length) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
}

export function photoMessage(alt, online) {
  const name = String(alt || "").trim() || "deze foto";
  if (online) return `De foto (${name}) kwam niet door. De tekst kun je wel lezen.`;
  return `Je bent offline. De foto (${name}) stond nog niet op de tablet. De tekst kun je wel lezen.`;
}

export function photosFail(count, online) {
  const n = Number(count) || 0;
  if (n <= 1) return "";
  if (online) return `${n} foto's kwamen niet door. De tekst kun je wel lezen.`;
  return `Je bent offline. ${n} foto's stonden nog niet op de tablet. De tekst kun je wel lezen.`;
}

export function saveLabel(name, on) {
  return on
    ? `Bewaard. ${name} staat bij bewaard. Tik om het weg te halen.`
    : `Bewaren. ${name}`;
}

export function compareLabel(name, on) {
  return on
    ? `Gekozen. ${name} staat klaar om te vergelijken. Tik om het weg te halen.`
    : `Vergelijk. Zet ${name} klaar om te vergelijken`;
}

export function savedStatus(name, on) {
  return on ? `${name} staat bij bewaard, op deze tablet.` : `${name} staat niet meer bij bewaard.`;
}

export function offlineBanner(videoCached) {
  return videoCached ? shellCopy.offlineBannerSaved : shellCopy.offlineBanner;
}

export function compareVan(max = product.compareMax) {
  return `van ${compareWord(max)}`;
}

export function compareIntro(max = product.compareMax) {
  if (max === 2) {
    return {
      kicker: "Vergelijk",
      title: "Twee rassen naast elkaar",
      lede: "Kies twee rassen. Je ziet de feiten naast elkaar. De gids zegt niet welk paard beter is.",
    };
  }
  const word = compareWord(max);
  const titled = word.charAt(0).toUpperCase() + word.slice(1);
  return {
    kicker: "Vergelijk",
    title: `${titled} rassen naast elkaar`,
    lede: `Kies ${word} rassen. Je ziet de feiten naast elkaar. De gids zegt niet welk paard beter is.`,
  };
}

export function compareEmptyLead(count, max = product.compareMax) {
  const n = Number(count) || 0;
  if (max === 2) return n === 1 ? shellCopy.emptyCompareOne : shellCopy.emptyCompareNone;
  if (n <= 0) return `Kies ${compareWord(max)} rassen. Op elke kaart staat ook een knop Vergelijk.`;
  return "Kies nog een ras.";
}

export function compareFullNotice(max = product.compareMax) {
  if (max === 2) return "Je kunt er twee vergelijken. Haal er eerst één weg.";
  return `Je kunt er ${compareWord(max)} vergelijken. Haal er eerst één weg.`;
}

export function savedOnDeviceLine(count) {
  const n = Number(count) || 0;
  const place = product.favourites.scope === "device" ? "op deze tablet" : "in de lijst";
  return `${n} ${rasWord(n)} ${place}.`;
}

export function needsNetwork(href, base) {
  let url;
  let here;
  try {
    here = new URL(base);
    url = new URL(href, here);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.origin !== here.origin) return true;
  if (url.pathname === VIDEO_PATH || url.pathname === VIDEO_WEBM) return false;
  return url.pathname.endsWith(".mp4") || url.pathname.endsWith(".webm");
}

export function mainPhotoUrls(value) {
  const urls = new Set(["/horses/weide.jpg", "/horses/lichaam.jpg"]);
  const walk = (item) => {
    if (typeof item === "string" && item.startsWith("/horses/") && item.endsWith(".jpg") && !item.includes("..")) urls.add(item);
    else if (Array.isArray(item)) item.forEach(walk);
    else if (item && typeof item === "object") Object.values(item).forEach(walk);
  };
  walk(value);
  for (const breed of value?.breeds ?? []) {
    if (breed && typeof breed.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(breed.slug)) {
      urls.add(`/horses/${breed.slug}.jpg`);
    }
  }
  return [...urls];
}

// Byte range for the cached meadow recording. A video element asks for slices.
export function byteRange(total, header) {
  const size = Number(total) || 0;
  if (!header || size <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(String(header).trim());
  if (!match) return null;
  const suffix = match[1] === "" && match[2] !== "";
  let start;
  let end;
  if (suffix) {
    const tail = Number(match[2]);
    if (!Number.isFinite(tail) || tail <= 0) return null;
    start = Math.max(0, size - tail);
    end = size - 1;
  } else {
    start = match[1] === "" ? 0 : Number(match[1]);
    end = match[2] === "" ? size - 1 : Number(match[2]);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (start < 0 || start >= size || end < start) return null;
  end = Math.min(end, size - 1);
  return { start, end, total: size };
}

// 200 for a whole file, 206 for a usable range, 416 when the player asks past the end.
export function videoRangePlan(total, header) {
  const size = Number(total) || 0;
  if (size <= 0) return { status: 416, start: 0, end: 0, total: 0 };
  if (!header) return { status: 200, start: 0, end: size - 1, total: size };
  const span = byteRange(size, header);
  if (!span) return { status: 416, start: 0, end: 0, total: size };
  return { status: 206, start: span.start, end: span.end, total: span.total };
}

export function bootMessage(online) {
  const why = online ? shellCopy.bootOnline : shellCopy.bootOffline;
  return `${shellCopy.bootTitle} ${why} ${shellCopy.bootNext}`;
}

export const MAIN_SWIPE = ["/", "/rassen", "/kaart", "/vergelijk", "/favorieten"];

// Horizontal swipe between the five main tabs. Vertical scrolls, edge swipes
// and short moves stay with the page, so a child is never trapped.
export function swipeTarget(path, dx, dy, { blocked = false, edge = false } = {}) {
  if (blocked || edge) return null;
  const x = Number(dx) || 0;
  const y = Number(dy) || 0;
  if (Math.abs(x) < 72) return null;
  if (Math.abs(x) < Math.abs(y) * 1.35) return null;
  const index = MAIN_SWIPE.indexOf(path);
  if (index < 0) return null;
  if (x < 0 && index < MAIN_SWIPE.length - 1) return MAIN_SWIPE[index + 1];
  if (x > 0 && index > 0) return MAIN_SWIPE[index - 1];
  return null;
}

export function swipeBlockedTarget(node) {
  if (!node || typeof node.closest !== "function") return false;
  return Boolean(
    node.closest("input, select, textarea, video, dialog, .cmp-scroll, .chips, .body-map, .world-map, .search-row, .slot"),
  );
}

export function offlineLoadMessage(online) {
  if (online) return `${shellCopy.pageFailTitle} ${shellCopy.pageFail}`;
  return `${shellCopy.offlineLoadTitle} ${shellCopy.offlineLoad}`;
}
