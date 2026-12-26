import { firstUnanswered, parseFilters, quizForMode, randomBreed, toggleCompare } from "./src/logic.js";
import { product } from "./src/product.js";
import { esc, pageTitle, renderGids, renderNav, renderPage, shellStatus } from "./src/render.js";
import {
  VIDEO_PATH,
  VIDEO_WEBM,
  bootMessage,
  compareFullNotice,
  moveIndex,
  nearestHotspot,
  needsNetwork,
  normalizeTextSize,
  offlineBanner,
  offlineLoadMessage,
  photoMessage,
  photosFail,
  savedStatus,
  shellCopy,
  swipeBlockedTarget,
  swipeTarget,
  textSizeStatus,
} from "./src/shell.js";
import { createStore } from "./src/store.js";

const store = createStore(localStorage);
const emptyFilters = { q: "", ras: "", streek: "", grootte: "", gebruik: "", kleur: "", karakter: "" };

const state = {
  site: null,
  bootError: false,
  path: "/",
  filters: { ...emptyFilters },
  saved: [],
  answers: {},
  compare: [],
  englishNames: false,
  textSize: "gewoon",
  gaitId: "stap",
  gaitStep: 0,
  bodyId: "oog",
  videoOn: false,
  quizIndex: 0,
  quizMode: "alle",
  gearCat: "",
  mapPin: "",
  notice: "",
  online: true,
  videoCached: false,
  reduceMotion: false,
};

const main = document.querySelector("#inhoud");
const dialog = document.querySelector("#gids");
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let gidsHistory = false;
let gidsJustClosed = false;

function normalize(pathname) {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname || "/";
}

function readLocation() {
  state.path = normalize(location.pathname);
  state.filters = parseFilters(location.search);
}

function errorHtml() {
  const online = navigator.onLine;
  return `<div class="empty offline-load">
    <h1>${esc(online ? shellCopy.bootTitle : shellCopy.offlineLoadTitle)}</h1>
    <p>${esc(online ? shellCopy.bootOnline : shellCopy.bootOffline)}</p>
    <p>${esc(online ? shellCopy.bootNext : shellCopy.offlineLoad)}</p>
    <p><a class="text-link" href="/">${esc(shellCopy.toStart)}</a></p>
    <button type="button" class="btn btn-moss" data-action="retry">${esc(shellCopy.retry)}</button>
  </div>`;
}

function pageFailHtml() {
  const online = navigator.onLine;
  return `<div class="empty offline-load">
    <h1>${esc(online ? shellCopy.pageFailTitle : shellCopy.offlineLoadTitle)}</h1>
    <p>${esc(online ? shellCopy.pageFail : shellCopy.offlineLoad)}</p>
    <p><a class="text-link" href="/">${esc(shellCopy.toStart)}</a></p>
    <button type="button" class="btn btn-line" data-action="retry">${esc(shellCopy.retry)}</button>
  </div>`;
}

function say(message, { urgent = false } = {}) {
  const node = document.querySelector(urgent ? "#alarm" : "#zeg");
  if (!node || !message || node.dataset.current === message) return;
  node.dataset.current = message;
  if (!urgent) {
    node.textContent = message;
    return;
  }
  node.textContent = "";
  window.setTimeout(() => {
    if (node.dataset.current === message) node.textContent = message;
  }, 40);
}

let hintFrame = 0;
function markCompareHint() {
  window.cancelAnimationFrame(hintFrame);
  hintFrame = window.requestAnimationFrame(() => {
    const hint = main.querySelector(".cmp-hint");
    if (!hint) return;
    const needed = [...main.querySelectorAll(".cmp-scroll")].some((box) => box.scrollWidth > box.clientWidth + 1);
    hint.classList.toggle("is-needed", needed);
  });
}

function applyTextSize(size) {
  const next = normalizeTextSize(size);
  state.textSize = next;
  document.documentElement.dataset.text = next;
  for (const button of document.querySelectorAll("[data-action='text-size']")) {
    const on = button.dataset.size === next;
    button.setAttribute("aria-checked", on ? "true" : "false");
    button.tabIndex = on ? 0 : -1;
  }
  return next;
}

function focusHash(hash) {
  if (!hash || hash.length < 2) return false;
  let id = "";
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return false;
  }
  const target = document.getElementById(id);
  if (!target) return false;
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.scrollIntoView({ block: "start" });
  target.focus({ preventScroll: true });
  return true;
}

function paint({ scroll = "keep", focusKey = null, status = null } = {}) {
  const active = document.activeElement;
  const key = focusKey || active?.dataset?.focusKey || active?.id || "";
  const caret = active && typeof active.selectionStart === "number" ? active.selectionStart : null;
  document.body.dataset.page = state.path || "/";
  try {
    document.title = pageTitle(state);
    if (state.bootError || !state.site) main.innerHTML = errorHtml();
    else main.innerHTML = renderPage(state);
  } catch {
    main.innerHTML = pageFailHtml();
    say(offlineLoadMessage(navigator.onLine), { urgent: true });
    return;
  }
  const nav = document.querySelector("#tabbar");
  if (nav) nav.innerHTML = state.site ? renderNav(state.path, state.saved.length) : "";
  const gidsButton = document.querySelector("#gids-open");
  if (gidsButton) {
    gidsButton.disabled = !state.site;
    gidsButton.setAttribute("aria-expanded", dialog.open ? "true" : "false");
  }
  const alarm = document.querySelector("#alarm");
  if (alarm && !state.bootError) {
    alarm.textContent = "";
    delete alarm.dataset.current;
  }
  if (state.bootError) say(bootMessage(navigator.onLine), { urgent: true });
  else say(status ?? shellStatus(state));

  markCompareHint();
  if (scroll === "top") {
    window.scrollTo(0, 0);
    main.scrollTop = 0;
    main.focus({ preventScroll: true });
    return;
  }
  if (scroll === "hash" && focusHash(location.hash)) return;
  if (!key) return;
  const next = main.querySelector(`[data-focus-key="${CSS.escape(key)}"]`) || document.getElementById(key);
  if (!next) return;
  next.focus({ preventScroll: true });
  if (caret != null && typeof next.setSelectionRange === "function") {
    const at = Math.min(caret, next.value.length);
    next.setSelectionRange(at, at);
  }
}

function go(url, { replace = false } = {}) {
  settleSearch();
  const next = new URL(url, location.origin);
  const hadGids = Boolean(history.state?.gids);
  if (dialog.open) {
    gidsHistory = false;
    dialog.close();
  }
  const nextPath = normalize(next.pathname);
  const samePage = nextPath === state.path && next.search === location.search;
  const dest = `${next.pathname}${next.search}${next.hash}`;
  if (hadGids && !replace) history.replaceState({}, "", dest);
  else history[replace ? "replaceState" : "pushState"]({}, "", dest);
  if (samePage && next.hash) {
    focusHash(next.hash);
    return;
  }
  readLocation();
  state.notice = "";
  const note = document.querySelector("#link-note");
  if (note) note.hidden = true;
  paint({ scroll: next.hash ? "hash" : "top" });
}

function sameBreed(slug) {
  return state.site.breeds.some((breed) => breed.slug === slug);
}

function breedName(slug) {
  return state.site?.breeds.find((breed) => breed.slug === slug)?.name ?? "Dit ras";
}

function handleAction(el) {
  settleSearch();
  const action = el.dataset.action;
  if (action === "text-size") {
    const next = store.setTextSize(el.dataset.size);
    applyTextSize(next);
    const status = store.failed() ? shellCopy.writeFailed : textSizeStatus(next);
    if (!state.site && !state.bootError) {
      say(status);
      return;
    }
    paint({ scroll: "keep", focusKey: `text-${next}`, status });
    return;
  }
  if (action === "retry") {
    location.reload();
    return;
  }
  if (action === "close-gids") {
    dialog.close();
    restoreGidsFocus();
    return;
  }
  if (!state.site) return;

  if (action === "filter") {
    const key = el.dataset.key;
    const value = el.dataset.value;
    const filters = { ...state.filters, ras: "", [key]: state.filters[key] === value ? "" : value };
    history.replaceState({}, "", `/rassen${query(filters)}`);
    readLocation();
    state.notice = "";
    paint();
    return;
  }
  if (action === "clear-filters") {
    history.replaceState({}, "", "/rassen");
    readLocation();
    paint();
    return;
  }
  if (action === "save") {
    const was = state.saved.includes(el.dataset.slug);
    state.saved = store.toggleSaved(el.dataset.slug);
    const status = store.failed()
      ? shellCopy.saveFailed
      : savedStatus(breedName(el.dataset.slug), !was);
    paint({ scroll: "keep", status });
    return;
  }
  if (action === "compare") {
    const result = toggleCompare(state.compare, el.dataset.slug, product.compareMax);
    state.compare = store.setCompare(result.list);
    if (store.failed()) state.notice = shellCopy.writeFailed;
    else state.notice = result.rejected ? compareFullNotice(product.compareMax) : "";
    paint();
    return;
  }
  if (action === "update-app") {
    if (!("serviceWorker" in navigator)) {
      say(shellCopy.updateMissing);
      return;
    }
    navigator.serviceWorker.getRegistration().then((reg) => {
      const worker = reg?.waiting || reg?.installing;
      if (!worker) {
        say(shellCopy.updateMissing);
        return;
      }
      worker.postMessage({ type: "skip-waiting" });
    }).catch(() => say(shellCopy.updateMissing));
    return;
  }
  if (action === "map") {
    const value = el.dataset.value;
    const streek = state.filters.streek === value ? "" : value;
    history.replaceState({}, "", streek ? `/kaart?streek=${encodeURIComponent(streek)}` : "/kaart");
    readLocation();
    paint();
    return;
  }
  if (action === "gait") {
    state.gaitId = el.dataset.value;
    state.gaitStep = 0;
    paint();
    return;
  }
  if (action === "next-step") {
    const gait = state.site.gaits.find((item) => item.id === state.gaitId) ?? state.site.gaits[0];
    state.gaitStep = (state.gaitStep + 1) % gait.steps.length;
    paint();
    return;
  }
  if (action === "body") {
    state.bodyId = el.dataset.value;
    paint();
    return;
  }
  if (action === "play-video") {
    if (navigator.onLine || state.videoCached) {
      state.videoOn = true;
      paint({
        focusKey: "hero-video",
        status: state.reduceMotion ? shellCopy.videoReady : shellCopy.videoName,
      });
      const video = main.querySelector(".hero-video");
      if (video && !state.reduceMotion) {
        video.play?.().catch(() => say(shellCopy.videoReady));
      }
    } else {
      state.videoOn = "offline";
      state.online = false;
      paint({ focusKey: "play-video", status: shellCopy.videoOffline });
    }
    return;
  }
  if (action === "close-video") {
    state.videoOn = false;
    paint({ focusKey: "play-video" });
    return;
  }
  if (action === "answer") {
    const id = el.dataset.id;
    if (state.answers[id]) return;
    state.answers = store.setAnswer(id, el.dataset.value);
    paint({ focusKey: "quiz-next", status: store.failed() ? shellCopy.writeFailed : null });
    return;
  }
  if (action === "next-quiz") {
    state.quizIndex += 1;
    paint({ scroll: "top" });
    return;
  }
  if (action === "reset-quiz") {
    state.answers = store.resetAnswers();
    if (store.failed()) {
      paint({ scroll: "keep", focusKey: "quiz-reset", status: shellCopy.writeFailed });
      return;
    }
    state.quizIndex = 0;
    paint({ scroll: "top", focusKey: "vraag-titel" });
    return;
  }
  if (action === "quiz-mode") {
    state.quizMode = el.dataset.value === "kort" ? "kort" : "alle";
    state.quizIndex = firstUnanswered(quizForMode(state.site.quiz, state.quizMode), state.answers);
    paint({ scroll: "top", focusKey: state.quizMode === "kort" ? "quiz-kort" : "quiz-alle" });
    return;
  }
  if (action === "surprise") {
    const breed = randomBreed(state.site.breeds, state.filters.ras);
    if (!breed) return;
    go(`/rassen?ras=${encodeURIComponent(breed.slug)}`);
    return;
  }
  if (action === "gear") {
    state.gearCat = el.dataset.value || "";
    paint({ scroll: "keep", focusKey: `gear-${state.gearCat || "alles"}` });
    return;
  }
  if (action === "map-pin") {
    state.mapPin = state.mapPin === el.dataset.value ? "" : el.dataset.value;
    paint({ scroll: "keep", focusKey: `pin-${el.dataset.value}` });
  }
}

function query(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

function applyBanner() {
  const banner = document.querySelector("#offline");
  if (!banner) return;
  banner.textContent = offlineBanner(state.videoCached);
  banner.hidden = state.online;
  if (state.online) {
    const note = document.querySelector("#link-note");
    if (note) note.hidden = true;
  }
}

function showLinkNote(message) {
  const note = document.querySelector("#link-note");
  if (note) {
    note.textContent = message;
    note.hidden = false;
  }
  say(message, { urgent: true });
}

function showUpdate() {
  const bar = document.querySelector("#update");
  if (!bar || !bar.hidden) return;
  bar.hidden = false;
  say(shellCopy.updateReady);
}

async function refreshVideoCache() {
  if (!("caches" in window)) return;
  try {
    state.videoCached = Boolean(await caches.match(VIDEO_PATH) || await caches.match(VIDEO_WEBM));
  } catch {
    state.videoCached = false;
  }
  applyBanner();
}

function syncNet() {
  const online = navigator.onLine;
  const changed = state.online !== online;
  state.online = online;
  applyBanner();
  if (!changed) return;
  settleSearch();
  if (!online && state.videoOn === true && !state.videoCached) state.videoOn = "offline";
  const status = online ? shellCopy.onlineAgain : offlineBanner(state.videoCached);
  if (state.site && !state.bootError) paint({ scroll: "keep", status });
  else if (!online) say(status);
}

document.addEventListener("click", (event) => {
  const map = event.target instanceof Element ? event.target.closest(".body-map") : null;
  const hotspot = event.target instanceof Element ? event.target.closest(".hotspot") : null;
  if (map && hotspot && event.detail > 0) {
    const rect = map.getBoundingClientRect();
    if (rect.width && rect.height) {
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      const points = [...map.querySelectorAll(".hotspot")].map((spot) => ({
        id: spot.dataset.value,
        x: parseFloat(spot.style.left),
        y: parseFloat(spot.style.top),
      }));
      const id = nearestHotspot(points, x, y);
      const nearest = id ? map.querySelector(`.hotspot[data-value="${CSS.escape(id)}"]`) : null;
      if (nearest && nearest !== hotspot) {
        event.preventDefault();
        event.stopPropagation();
        nearest.focus({ preventScroll: true });
        handleAction(nearest);
        return;
      }
    }
  }
  const actionEl = event.target.closest("[data-action]");
  if (actionEl && !["INPUT", "SELECT", "TEXTAREA"].includes(actionEl.tagName)) {
    event.preventDefault();
    handleAction(actionEl);
    return;
  }
  const link = event.target.closest("a[href]");
  if (!link) return;
  if (link.classList.contains("skip")) {
    event.preventDefault();
    focusHash(link.hash);
    return;
  }
  if (needsNetwork(link.href, location.origin)) {
    if (!navigator.onLine) {
      event.preventDefault();
      const message = link.pathname.endsWith(".mp4") ? shellCopy.videoFileOffline : shellCopy.linkOffline;
      showLinkNote(message);
    }
    return;
  }
  if (link.origin !== location.origin) return;
  if (link.target === "_blank" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (dialog.open) dialog.close();
  go(`${link.pathname}${link.search}${link.hash}`);
});

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (event.key === "Escape" && state.videoOn === true && !dialog.open) {
    event.preventDefault();
    state.videoOn = false;
    paint({ focusKey: "play-video" });
    return;
  }
  if (event.key === "Enter" && target.id === "filter-zoek") {
    event.preventDefault();
    window.clearTimeout(filterTimer);
    filterTimer = 0;
    state.filters = { ...state.filters, q: target.value, ras: "" };
    history.replaceState({}, "", `/rassen${query(state.filters)}`);
    state.notice = "";
    paint();
    return;
  }
  if (["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
  const group = target.closest("[data-keys]");
  if (!group) return;
  const current = target.closest("button, a[href]");
  if (!current || !group.contains(current)) return;
  const stops = [...group.querySelectorAll("button, a[href]")];
  const index = stops.indexOf(current);
  if (index < 0) return;
  const nextIndex = moveIndex(index, stops.length, event.key);
  if (nextIndex == null) return;
  event.preventDefault();
  const next = stops[nextIndex];
  if (group.dataset.keys === "tab") next.click();
  next.focus();
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!form?.hasAttribute("data-search")) return;
  event.preventDefault();
  const q = String(new FormData(form).get("q") ?? "");
  go(`/rassen${query({ ...emptyFilters, q })}`);
});

let filterTimer = 0;

function settleSearch() {
  const pending = Boolean(filterTimer);
  window.clearTimeout(filterTimer);
  filterTimer = 0;
  if (!pending || history.state?.gids) return;
  if (normalize(location.pathname) !== "/rassen") return;
  const dest = `/rassen${query(state.filters)}`;
  if (`${location.pathname}${location.search}` !== dest) history.replaceState({}, "", dest);
}

document.addEventListener("input", (event) => {
  if (event.target.id !== "filter-zoek") return;
  const value = event.target.value;
  state.filters = { ...state.filters, q: value, ras: "" };
  window.clearTimeout(filterTimer);
  filterTimer = window.setTimeout(() => {
    filterTimer = 0;
    history.replaceState({}, "", `/rassen${query(state.filters)}`);
    state.notice = "";
    paint();
  }, 140);
});

document.addEventListener("change", (event) => {
  settleSearch();
  const el = event.target;
  if (el.dataset.action === "english") {
    state.englishNames = store.setEnglishNames(el.checked);
    paint({ status: store.failed() ? shellCopy.writeFailed : null });
    return;
  }
  if (el.dataset.action === "compare-slot") {
    const slot = Number(el.dataset.slot);
    const max = product.compareMax;
    const next = Array.from({ length: max }, (_, index) => state.compare[index] ?? "");
    next[slot] = el.value;
    if (max === 2) {
      if (next[0] && next[0] === next[1]) next[1] = "";
    } else {
      for (let index = 0; index < next.length; index += 1) {
        if (index !== slot && next[index] && next[index] === next[slot]) next[index] = "";
      }
    }
    state.compare = store.setCompare(next.filter((slug) => slug && sameBreed(slug)));
    state.notice = store.failed() ? shellCopy.writeFailed : "";
    paint();
  }
});

const photoNotes = [];
let photoTimer = 0;
function queuePhoto(message) {
  photoNotes.push(message);
  window.clearTimeout(photoTimer);
  photoTimer = window.setTimeout(() => {
    const items = photoNotes.splice(0, photoNotes.length);
    const summary = photosFail(items.length, navigator.onLine);
    say(summary || items[0] || "");
  }, 60);
}

document.addEventListener(
  "error",
  (event) => {
    const video = event.target;
    if (video instanceof HTMLVideoElement) {
      if (video.dataset.broken === "1") return;
      video.dataset.broken = "1";
      const message = navigator.onLine ? shellCopy.videoMissing : shellCopy.videoFileOffline;
      const note = document.createElement("p");
      note.className = "notice";
      note.textContent = message;
      video.insertAdjacentElement("afterend", note);
      say(message, { urgent: true });
      return;
    }
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.broken === "1") return;
    img.dataset.broken = "1";
    const src = img.getAttribute("src") || "";
    const alt = img.alt || "";
    const frame = img.closest(".photo-frame, .photo-plain");
    const frameClass = frame ? frame.className : "";
    const host = frame || img;
    const box = document.createElement("div");
    box.className = "photo-fallback";
    const title = document.createElement("strong");
    title.textContent = shellCopy.photoTitle;
    const text = document.createElement("p");
    text.textContent = photoMessage(alt, navigator.onLine);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-line";
    button.textContent = shellCopy.photoRetry;
    button.addEventListener("click", () => {
      const fresh = document.createElement("img");
      fresh.alt = alt;
      fresh.decoding = "async";
      fresh.loading = "eager";
      const width = img.getAttribute("width");
      const height = img.getAttribute("height");
      if (width) fresh.setAttribute("width", width);
      if (height) fresh.setAttribute("height", height);
      const retrySrc = navigator.onLine && src
        ? `${src}${src.includes("?") ? "&" : "?"}opnieuw=${Date.now()}`
        : src;
      if (frameClass) {
        const wrap = document.createElement("div");
        wrap.className = frameClass;
        wrap.append(fresh);
        box.replaceWith(wrap);
      } else box.replaceWith(fresh);
      fresh.src = retrySrc;
    });
    box.append(title, text, button);
    host.replaceWith(box);
    queuePhoto(text.textContent);
  },
  true,
);

document.addEventListener("focusin", (event) => {
  const el = event.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.closest(".tabbar, .skip")) return;
  const chip = el.closest(".chips .chip, .chips a, .chips button, .atlas .place");
  const target = chip || (el.matches("input, select, textarea, button") ? el : null);
  if (!target) return;
  target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
});

function openGids() {
  if (!state.site || dialog.open) return;
  dialog.showModal();
  document.querySelector("#gids-open")?.setAttribute("aria-expanded", "true");
  document.querySelector("#gids-sluit")?.focus();
  if (!history.state?.gids) {
    history.pushState({ gids: true }, "");
    gidsHistory = true;
  }
}

document.querySelector("#gids-open").addEventListener("click", openGids);

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

function restoreGidsFocus() {
  const opener = document.querySelector("#gids-open");
  if (!opener) return;
  const active = document.activeElement;
  if (!active || active === document.body || dialog.contains(active)) opener.focus();
}

dialog.addEventListener("close", () => {
  document.querySelector("#gids-open")?.setAttribute("aria-expanded", "false");
  const shouldBack = gidsHistory && history.state?.gids;
  if (shouldBack) {
    gidsHistory = false;
    gidsJustClosed = true;
    history.back();
  }
  window.setTimeout(restoreGidsFocus, 0);
});

window.addEventListener("popstate", () => {
  window.clearTimeout(filterTimer);
  filterTimer = 0;
  if (dialog.open) {
    gidsHistory = false;
    dialog.close();
    return;
  }
  const nextPath = normalize(location.pathname);
  const same = nextPath === state.path && location.search === query(state.filters);
  readLocation();
  if (same) {
    if (gidsJustClosed) {
      gidsJustClosed = false;
      return;
    }
    if (location.hash) focusHash(location.hash);
    else {
      window.scrollTo(0, 0);
      main.scrollTop = 0;
      main.focus({ preventScroll: true });
    }
    return;
  }
  gidsJustClosed = false;
  state.notice = "";
  paint({ scroll: location.hash ? "hash" : "top" });
});

window.addEventListener("online", syncNet);
window.addEventListener("offline", syncNet);
window.addEventListener("resize", markCompareHint);
motionQuery.addEventListener?.("change", () => {
  state.reduceMotion = motionQuery.matches;
  if (state.site) paint({ scroll: "keep" });
});

if ("scrollRestoration" in history) history.scrollRestoration = "manual";

async function boot() {
  state.online = navigator.onLine;
  state.reduceMotion = motionQuery.matches;
  applyTextSize(store.read().textSize);
  try {
    const response = await fetch("/content/site.json");
    if (!response.ok) throw new Error(String(response.status));
    const payload = await response.json();
    if (!payload || payload.offline || !Array.isArray(payload.breeds)) throw new Error("offline");
    state.site = payload;
    const stored = store.read();
    state.saved = stored.saved;
    state.answers = stored.answers;
    state.compare = stored.compare.filter((slug) => sameBreed(slug));
    state.englishNames = stored.englishNames;
    state.textSize = stored.textSize;
    applyTextSize(state.textSize);
    state.gaitId = state.site.gaits[0]?.id ?? "stap";
    state.bodyId = state.site.body[0]?.id ?? "oog";
    state.quizIndex = firstUnanswered(quizForMode(state.site.quiz, state.quizMode), state.answers);
    dialog.innerHTML = renderGids(state.site);
  } catch {
    state.bootError = true;
  }
  readLocation();
  await refreshVideoCache();
  applyBanner();
  paint({ scroll: location.hash ? "hash" : "none" });
  if (!state.online) say(offlineBanner(state.videoCached));
  if ("serviceWorker" in navigator) watchUpdates();
}

function watchUpdates() {
  let hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) {
      hadController = true;
      scheduleWarmCache();
      return;
    }
    location.reload();
  });
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "video-cached") {
      const was = state.videoCached;
      state.videoCached = true;
      applyBanner();
      if (!was && state.site && state.path === "/") {
        paint({ scroll: "keep", status: state.online ? null : offlineBanner(true) });
      } else if (!was && !state.online) say(offlineBanner(true));
      return;
    }
    if (event.data?.type === "update-ready") {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg?.waiting && navigator.serviceWorker.controller) showUpdate();
      }).catch(() => {});
    }
  });
  navigator.serviceWorker.register("/sw.js", { type: "module" }).then((reg) => {
    const arm = (worker) => {
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state !== "installed") return;
        if (navigator.serviceWorker.controller) showUpdate();
        else worker.postMessage({ type: "skip-waiting" });
      });
    };
    arm(reg.installing);
    reg.addEventListener("updatefound", () => arm(reg.installing));
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate();
    else if (reg.waiting) reg.waiting.postMessage({ type: "skip-waiting" });
    scheduleWarmCache(reg);
    reg.update().catch(() => {});
    return refreshVideoCache();
  }).catch(() => {});
}

function scheduleWarmCache(reg) {
  const send = () => {
    const worker = reg?.active || navigator.serviceWorker.controller;
    worker?.postMessage({ type: "warm-cache" });
  };
  if ("requestIdleCallback" in window) window.requestIdleCallback(send, { timeout: 2200 });
  else window.setTimeout(send, 1400);
}

let swipeStart = null;
document.addEventListener(
  "touchstart",
  (event) => {
    if (event.touches.length !== 1) {
      swipeStart = null;
      return;
    }
    const touch = event.touches[0];
    const target = event.target instanceof Element ? event.target : null;
    swipeStart = {
      x: touch.clientX,
      y: touch.clientY,
      t: Date.now(),
      blocked: dialog.open || swipeBlockedTarget(target),
      edge: touch.clientX < 28 || touch.clientX > window.innerWidth - 28,
    };
  },
  { passive: true },
);
document.addEventListener(
  "touchend",
  (event) => {
    if (!swipeStart || event.changedTouches.length !== 1) {
      swipeStart = null;
      return;
    }
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipeStart.x;
    const dy = touch.clientY - swipeStart.y;
    const elapsed = Date.now() - swipeStart.t;
    const blocked = swipeStart.blocked;
    const edge = swipeStart.edge;
    swipeStart = null;
    if (elapsed > 700) return;
    const swipePath = state.path === "/rassen" && state.filters.ras ? "" : state.path;
    const next = swipeTarget(swipePath, dx, dy, { blocked, edge });
    if (!next) return;
    go(next);
  },
  { passive: true },
);
document.addEventListener(
  "touchcancel",
  () => {
    swipeStart = null;
  },
  { passive: true },
);

boot();
