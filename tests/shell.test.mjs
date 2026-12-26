import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, readFile } from "node:fs/promises";
import { test } from "node:test";
import { copy } from "../src/copy.js";
import {
  breedSuggestions,
  filterBreeds,
  firstUnanswered,
  matchesBreed,
  sortBreeds,
  toggleCompare,
} from "../src/logic.js";
import { esc, renderNav, renderPage, shellStatus } from "../src/render.js";
import {
  CACHE_NAME,
  VIDEO_PATH,
  bootMessage,
  offlineLoadMessage,
  swipeTarget,
  byteRange,
  compareLabel,
  mainPhotoUrls,
  moveIndex,
  nearestHotspot,
  needsNetwork,
  offlineBanner,
  photoMessage,
  photoSet,
  photoSize,
  photosFail,
  rasWord,
  saveLabel,
  savedOnDeviceLine,
  shellCopy,
  videoRangePlan,
} from "../src/shell.js";
import { product } from "../src/product.js";
import { createStore } from "../src/store.js";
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

test("published breed text is unchanged", () => {
  const hash = createHash("sha256").update(JSON.stringify(site.breeds.slice(0, 33))).digest("hex");
  assert.equal(hash, "1ff0649bd800b3dc5a3474dfbbc38579ea299137eb1767d27574f9eb5f612888");
  assert.equal(site.breeds.length, 44);
  assert.equal(site.breeds[0].slug, "belgisch-trekpaard");
  assert.equal(site.breeds[32].slug, "mustang");
});

test("the same photos also exist as compressed pictures", async () => {
  for (const file of [
    "horses/fjord.jpg",
    "horses/fjord.webp",
    "horses/fjord.avif",
    "horses/fjord-864.webp",
    "horses/fjord-864.avif",
    "horses/weide-896.webp",
    "horses/lichaam.avif",
    "horses/weide.webm",
  ]) {
    await access(new URL(`../${file}`, import.meta.url));
  }
});

test("every breed photo is already in the gids", async () => {
  assert.equal(site.breeds.length, 44);
  for (const breed of site.breeds) {
    await access(new URL(`../horses/${breed.slug}.jpg`, import.meta.url));
    assert.ok(breed.paragraphs.length > 0);
    assert.ok(breed.summary);
  }
});

test("filters and sort follow the published rules", () => {
  const belgie = filterBreeds(site.breeds, { ...empty, streek: "België" }, site.regionOrder);
  assert.ok(belgie.some((breed) => breed.slug === "ardenner"));
  assert.equal(belgie.some((breed) => breed.slug === "arabier"), false);
  const quiet = filterBreeds(site.breeds, { ...empty, karakter: "rustig", grootte: "zwaar" }, site.regionOrder);
  assert.ok(quiet.every((breed) => breed.tempTag === "rustig" && breed.size === "zwaar"));
  assert.equal(matchesBreed(site.breeds.find((breed) => breed.slug === "ijslander"), { ...empty, q: "tölt" }), true);
  const sorted = sortBreeds(site.breeds, site.regionOrder);
  assert.equal(sorted[0].slug, "ardenner");
  assert.equal(sorted.at(-1).regions.includes("Wereld"), true);
});

test("a near miss suggests the breed name and does not invent one", () => {
  const hits = breedSuggestions(site.breeds, "friees");
  assert.equal(hits[0].slug, "friese");
  assert.equal(breedSuggestions(site.breeds, "xyzqq").length, 0);
});

test("compare keeps two breeds", () => {
  const first = toggleCompare([], "fjord");
  const second = toggleCompare(first.list, "haflinger");
  const third = toggleCompare(second.list, "shire");
  assert.deepEqual(second.list, ["fjord", "haflinger"]);
  assert.equal(third.rejected, true);
  assert.deepEqual(third.list, ["fjord", "haflinger"]);
  const removed = toggleCompare(second.list, "fjord");
  assert.deepEqual(removed.list, ["haflinger"]);
});

test("favourites stay in the old localStorage shape", () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key),
  };
  const store = createStore(storage);
  store.toggleSaved("fjord");
  store.setAnswer("schoft", "b");
  store.toggleSaved("haflinger");
  assert.deepEqual(store.read().saved, ["fjord", "haflinger"]);
  assert.equal(store.read().answers.schoft, "b");
  const parsed = JSON.parse(storage.getItem("paarden-gids"));
  assert.deepEqual(parsed, { state: { saved: ["fjord", "haflinger"], answers: { schoft: "b" } }, version: 0 });
  store.resetAnswers();
  assert.deepEqual(JSON.parse(storage.getItem("paarden-gids")).state.saved, ["fjord", "haflinger"]);
  assert.deepEqual(JSON.parse(storage.getItem("paarden-gids")).state.answers, {});
});

test("quiz resumes at the first open question", () => {
  assert.equal(firstUnanswered(site.quiz, {}), 0);
  assert.equal(firstUnanswered(site.quiz, { [site.quiz[0].id]: "a" }), 1);
  const all = Object.fromEntries(site.quiz.map((item) => [item.id, item.answer]));
  assert.equal(firstUnanswered(site.quiz, all), site.quiz.length);
});

test("pages render the published words and mark open questions", () => {
  const home = renderPage(state());
  assert.match(home, new RegExp(copy.home.lede));
  assert.equal(home.includes("undefined"), false);
  assert.equal(home.includes("[object Object]"), false);
  const map = renderPage(state({ path: "/kaart" }));
  assert.match(map, /België/);
  assert.match(map, /map-pin/);
  const compare = renderPage(state({ path: "/vergelijk", compare: ["fjord", "haflinger"] }));
  assert.match(compare, /Nog te vragen aan Noa/);
  assert.match(compare, /Fjord/);
  assert.match(compare, /Haflinger/);
  const detail = renderPage(state({ path: "/rassen", filters: { ...empty, ras: "fjord" } }));
  const fjord = site.breeds.find((breed) => breed.slug === "fjord");
  assert.match(detail, new RegExp(fjord.paragraphs[0].slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  const missing = renderPage(state({ path: "/rassen", filters: { ...empty, ras: "geen-ras" } }));
  assert.match(missing, /Ras niet gevonden/);
  const saved = renderPage(state({ path: "/favorieten" }));
  assert.match(saved, /Nog niets bewaard/);
  for (const path of ["/", "/rassen", "/kaart", "/vergelijk", "/favorieten", "/leren", "/beroepen", "/legendes", "/beroemd", "/verhalen", "/gangen", "/lichaam", "/leven", "/geschiedenis", "/verzorging", "/uitrusting", "/disciplines", "/weetjes", "/woorden", "/check", "/nope"]) {
    const html = renderPage(state({ path }));
    assert.equal(html.includes("undefined"), false, path);
    assert.equal(html.includes("[object Object]"), false, path);
    for (const img of html.matchAll(/<img\b[^>]*>/g)) {
      assert.match(img[0], /\balt="/, path);
    }
  }
});

test("text is escaped", () => {
  assert.equal(esc(`<img src=x onerror=alert(1)>`), "&lt;img src=x onerror=alert(1)&gt;");
});

function contrast(hexA, hexB) {
  const lum = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const channel = (value) => {
      const s = value / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const r = channel((n >> 16) & 255);
    const g = channel((n >> 8) & 255);
    const b = channel(n & 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const left = lum(hexA);
  const right = lum(hexB);
  const [hi, lo] = left > right ? [left, right] : [right, left];
  return (hi + 0.05) / (lo + 0.05);
}

test("shell colours stay light and readable", async () => {
  const css = await readFile(new URL("../app.css", import.meta.url), "utf8");
  const token = (name) => {
    const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(match, name);
    return match[1];
  };
  const paper = token("paper");
  const card = token("card");
  const ink = token("ink");
  const muted = token("muted");
  const brass = token("brass");
  const moss = token("moss");
  const hay = token("hay");
  const line = token("line");
  assert.ok(contrast(muted, paper) >= 4.5);
  assert.ok(contrast(muted, card) >= 4.5);
  assert.ok(contrast(brass, paper) >= 4.5);
  assert.ok(contrast(brass, hay) >= 4.5);
  assert.ok(contrast(ink, paper) >= 7);
  assert.ok(contrast(paper, moss) >= 4.5);
  assert.ok(contrast(line, paper) >= 3);
  assert.ok(contrast(line, card) >= 3);
  assert.ok(contrast(line, hay) >= 3);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /prefers-contrast:\s*more/);
  assert.match(css, /forced-colors:\s*active/);
  assert.match(css, /background:\s*Highlight/);
  assert.match(css, /height:\s*auto/);
  assert.match(css, /safe-area-inset-left/);
  assert.match(css, /safe-area-inset-top/);
  assert.match(css, /grid-template-areas:\s*"brand gids" "type type"/);
  assert.match(css, /content-visibility:\s*auto/);
  assert.match(css, /contain-intrinsic-block-size:\s*auto 22rem/);
  assert.equal(css.includes("contain-intrinsic-size: auto 22rem"), false);
  assert.match(css, /@media print/);
  assert.match(css, /@page/);
  assert.match(css, /\.breed-sheet/);
  assert.match(css, /max-height:\s*860px/);
});

test("open questions, titles and main buttons stay put", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const manifest = JSON.parse(await readFile(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
  assert.match(html, /<title>Alles over paarden<\/title>/);
  assert.match(html, /apple-mobile-web-app-title" content="Paarden"/);
  assert.equal(manifest.name, "Alles over paarden");
  assert.equal(manifest.short_name, "Paarden");
  assert.match(html, new RegExp(shellCopy.offlineBanner.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(html, new RegExp(shellCopy.noscript.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  const nav = renderNav("/kaart", 1);
  const labels = [...nav.matchAll(/<span>([^<]+)<\/span>/g)].map((match) => match[1]);
  assert.deepEqual(labels, ["Start", "Rassen", "Kaart", "Vergelijk", "Bewaard"]);
  assert.match(nav, /aria-current="page"/);
  assert.match(nav, /Bewaard, 1 ras/);
  assert.match(renderNav("/", 2), /Bewaard, 2 rassen/);
  assert.equal(renderNav("/", 0).includes("0 ras"), false);
  const rassen = renderPage(state({ path: "/rassen" }));
  const map = renderPage(state({ path: "/kaart" }));
  const compare = renderPage(state({ path: "/vergelijk", compare: ["fjord", "haflinger"] }));
  assert.match(rassen, /De Engelse naam van een ras staat in de gids\. De uitleg is Nederlands\. Een Engelse tekst is er nog niet\./);
  assert.match(rassen, /Toon de Engelse naam/);
  assert.match(map, /wereldkaart/);
  assert.match(map, /map-pin/);
  assert.match(compare, /Nu passen er twee rassen naast elkaar\. Wil je er soms drie\?/);
  assert.equal((compare.match(/data-slot="/g) ?? []).length, 2);
  assert.equal(compare.includes('data-slot="2"'), false);
});

test("empty, missing and offline states tell a child what to do next", () => {
  const saved = renderPage(state({ path: "/favorieten" }));
  assert.match(saved, /Nog niets bewaard/);
  assert.match(saved, new RegExp(shellCopy.emptySavedNext.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  const noHits = renderPage(state({ path: "/rassen", filters: { ...empty, q: "xyzqq" } }));
  assert.match(noHits, new RegExp(copy.rassen.empty.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(noHits, /De hele lijst komt terug/);
  assert.match(noHits, /results-empty/);
  const map = renderPage(state({ path: "/kaart" }));
  assert.match(map, /Tik een streek/);
  assert.match(map, /Daarna kun je een ras openen/);
  assert.match(map, /<span class="sr-only"> rassen<\/span>/);
  assert.match(map, /<span class="sr-only"> ras<\/span>/);
  const compare = renderPage(state({ path: "/vergelijk", compare: ["fjord"] }));
  assert.match(compare, /Kies nog een tweede ras/);
  assert.match(compare, /Daarna zie je de feiten naast elkaar/);
  assert.match(compare, /van twee/);
  const missing = renderPage(state({ path: "/nope" }));
  assert.match(missing, /Deze bladzijde staat niet in de gids/);
  assert.match(missing, /href="\/rassen">Rassen/);
  assert.match(missing, /href="\/bewaard"|href="\/favorieten">Bewaard/);
  const offlineHome = renderPage(state({ online: false }));
  assert.equal(offlineHome.includes(".mp4"), false);
  assert.match(offlineHome, /korte opname heeft internet nodig/);
  const cachedVideo = renderPage(state({ online: false, videoCached: true, videoOn: true }));
  assert.match(cachedVideo, /\/horses\/weide\.mp4/);
  assert.match(cachedVideo, /\/horses\/weide\.webm/);
  assert.equal(offlineBanner(true), shellCopy.offlineBannerSaved);
  assert.equal(offlineBanner(false), shellCopy.offlineBanner);
  const playing = renderPage(state({ videoOn: true }));
  assert.match(playing, /\/horses\/weide\.mp4/);
  assert.match(playing, /\/horses\/weide\.webm/);
  assert.match(playing, /autoplay/);
  const calm = renderPage(state({ videoOn: true, reduceMotion: true }));
  assert.equal(calm.includes("autoplay"), false);
  assert.match(calm, /\/horses\/weide\.mp4/);
});

test("breed and compare pages name controls and keep the published fields", () => {
  const detail = renderPage(state({ path: "/rassen", filters: { ...empty, ras: "fjord" }, saved: ["fjord"], compare: ["fjord"] }));
  assert.match(detail, /class="breed-sheet"/);
  assert.match(detail, new RegExp(saveLabel("Fjord", true).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(detail, new RegExp(compareLabel("Fjord", true).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(detail, /Bewaard/);
  assert.match(detail, /Gekozen/);
  assert.match(detail, /Norwegian Fjord/);
  const compare = renderPage(state({ path: "/vergelijk", compare: ["fjord", "haflinger"] }));
  assert.match(compare, /Onderwerp/);
  assert.match(compare, /Engelse naam/);
  assert.match(compare, /Schofthoogte/);
  assert.match(compare, /role="region"/);
  const gaits = renderPage(state({ path: "/gangen" }));
  assert.match(gaits, /role="tablist"/);
  assert.match(gaits, /aria-controls="gang-pane"/);
  assert.match(gaits, /tabindex="-1"/);
  assert.match(gaits, /print-only/);
  assert.match(gaits, /screen-only/);
  const bodyPage = renderPage(state({ path: "/lichaam" }));
  assert.match(bodyPage, /print-only/);
  assert.ok(bodyPage.split("print-only")[1].includes("<h2>"));
  assert.equal(shellStatus(state({ path: "/favorieten" })), `${copy.savedPage.empty} ${shellCopy.emptySavedNext}`);
  assert.match(shellStatus(state({ path: "/gangen" })), /Stap/);
  assert.match(shellStatus(state({ path: "/nope" })), /Deze bladzijde staat niet in de gids/);
  assert.match(bootMessage(false), /nog niet op deze tablet/);
  assert.equal(photoMessage("Fjord", false).includes("offline"), true);
  assert.equal(photosFail(1, true), "");
  assert.match(photosFail(3, false), /3 foto's/);
  assert.equal(rasWord(1), "ras");
  assert.equal(moveIndex(0, 4, "ArrowRight"), 1);
  assert.equal(moveIndex(0, 4, "ArrowLeft"), 3);
  assert.equal(moveIndex(2, 4, "Home"), 0);
  assert.equal(moveIndex(2, 4, "End"), 3);
  assert.equal(moveIndex(1, 4, "Enter"), null);
});

test("text size stays out of the favourites record", () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key),
  };
  const store = createStore(storage);
  store.toggleSaved("fjord");
  store.setTextSize("groot");
  store.setEnglishNames(true);
  assert.deepEqual(JSON.parse(storage.getItem("paarden-gids")), {
    state: { saved: ["fjord"], answers: {} },
    version: 0,
  });
  assert.deepEqual(JSON.parse(storage.getItem("paarden-gids-voorkeur")), {
    englishNames: true,
    textSize: "groot",
  });
  store.setTextSize("anders");
  assert.equal(store.read().textSize, "gewoon");
  assert.equal(store.read().englishNames, true);
  assert.deepEqual(store.read().saved, ["fjord"]);
});

test("the meadow recording is cached, and no other video is added", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.equal(VIDEO_PATH, "/horses/weide.mp4");
  assert.match(sw, /VIDEO_PATH/);
  assert.match(sw, /Content-Range/);
  assert.match(sw, /endsWith\("\.mp4"\)/);
  assert.match(sw, /VIDEO_WEBM/);
  assert.match(sw, /\.avif/);
  assert.equal(CACHE_NAME, "paarden-gids-shell-v9");
  assert.equal(shellCopy.bootNext.includes("altijd"), false);
  assert.equal(shellCopy.swOffline.includes("altijd"), false);
  assert.match(shellCopy.bootNext, /zodra ze op de tablet staat/);
  assert.match(shellCopy.swOffline, /zodra ze op de tablet staat/);
  assert.match(saveLabel("Fjord", false), /^Bewaren\./);
  assert.match(saveLabel("Fjord", true), /^Bewaard\./);
  assert.match(compareLabel("Fjord", false), /^Vergelijk\./);
  assert.match(compareLabel("Fjord", true), /^Gekozen\./);
  assert.match(sw, new RegExp(CACHE_NAME));
  assert.match(sw, /warm-cache/);
  assert.match(sw, /keepOlderMedia/);
  assert.match(sw, /videoRangePlan/);
  assert.match(sw, /content-encoding/);
  assert.match(sw, /status: 416/);
  assert.match(sw, /shellCopy\.swOffline/);
  assert.match(shellCopy.swOffline, /nog niet bewaard/);
  assert.match(sw, /skip-waiting/);
  assert.match(sw, /mainPhotoUrls/);
  assert.match(sw, /src\/shell\.js/);
  assert.match(sw, /src\/product\.js/);
  assert.match(app, /type:\s*"module"/);
  assert.deepEqual(byteRange(1000, "bytes=0-99"), { start: 0, end: 99, total: 1000 });
  assert.deepEqual(byteRange(1000, "bytes=0-"), { start: 0, end: 999, total: 1000 });
  assert.deepEqual(byteRange(1000, "bytes=-100"), { start: 900, end: 999, total: 1000 });
  assert.equal(byteRange(1000, "bytes=1000-"), null);
  assert.equal(byteRange(1000, "notes"), null);
  assert.equal(needsNetwork("https://example.com/film", "https://tablet.local"), true);
  assert.equal(needsNetwork("https://tablet.local/horses/weide.mp4", "https://tablet.local"), false);
  assert.equal(needsNetwork("https://tablet.local/horses/weide.webm", "https://tablet.local"), false);
  assert.equal(needsNetwork("https://tablet.local/horses/ander.mp4", "https://tablet.local"), true);
  assert.equal(needsNetwork("https://tablet.local/horses/ander.webm", "https://tablet.local"), true);
  assert.equal(needsNetwork("https://tablet.local/rassen", "https://tablet.local"), false);
  assert.equal(needsNetwork("mailto:fien@example.com", "https://tablet.local"), false);
  const urls = mainPhotoUrls(site);
  assert.ok(urls.includes("/horses/fjord.jpg"));
  assert.ok(urls.includes("/horses/weide.jpg"));
  assert.ok(urls.includes("/horses/lichaam.jpg"));
  assert.equal(urls.every((url) => url.endsWith(".jpg")), true);
  assert.equal(new Set(urls).size, urls.length);
});

test("questions 6 to 10 stay in one config until someone answers them", async () => {
  assert.equal(product.homeShortName, "Paarden");
  assert.equal(product.homeTitle, "Alles over paarden");
  assert.equal(product.compareMax, 2);
  assert.deepEqual(product.mainNav.map((item) => item.label), ["Start", "Rassen", "Kaart", "Vergelijk", "Bewaard"]);
  assert.deepEqual(product.mainNav.map((item) => item.href), ["/", "/rassen", "/kaart", "/vergelijk", "/favorieten"]);
  assert.equal(product.englishNames.list, "switch");
  assert.equal(product.englishNames.detail, "always");
  assert.equal(product.englishNames.compare, "always");
  assert.equal(product.englishNames.defaultOn, false);
  assert.equal(product.englishNames.switchLabel, "Toon de Engelse naam");
  assert.equal(product.favourites.scope, "device");
  assert.equal(product.favourites.storageKey, "paarden-gids");
  assert.equal(product.favourites.version, 0);
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const manifest = JSON.parse(await readFile(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
  const css = await readFile(new URL("../app.css", import.meta.url), "utf8");
  assert.match(html, new RegExp(`<title>${product.homeTitle}</title>`));
  assert.match(html, new RegExp(`apple-mobile-web-app-title" content="${product.homeShortName}"`));
  assert.equal(manifest.name, product.homeTitle);
  assert.equal(manifest.short_name, product.homeShortName);
  assert.match(css, new RegExp(`content: "${product.homeTitle}"`));
  assert.match(html, new RegExp(shellCopy.updateReady.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(html, new RegExp(shellCopy.updateButton.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(html, /id="update"/);
  assert.match(html, /id="link-note"/);
  assert.match(html, /data-action="update-app"/);
});

test("compare and saved pages keep a large next step", () => {
  const compareEmpty = renderPage(state({ path: "/vergelijk" }));
  assert.match(compareEmpty, /empty-go/);
  assert.match(compareEmpty, /Kies twee rassen/);
  assert.match(compareEmpty, /cmp-hint/);
  const one = renderPage(state({ path: "/vergelijk", compare: ["fjord"] }));
  assert.match(one, /empty-go/);
  assert.match(one, /Kies nog een tweede ras/);
  const two = renderPage(state({ path: "/vergelijk", compare: ["fjord", "haflinger"] }));
  assert.match(two, /cmp-hint/);
  assert.equal((two.match(/data-slot="/g) ?? []).length, 2);
  const saved = renderPage(state({ path: "/favorieten" }));
  assert.match(saved, /empty-go/);
  assert.match(saved, /Nog niets bewaard/);
  const filled = renderPage(state({ path: "/favorieten", saved: ["fjord", "haflinger"] }));
  assert.equal(savedOnDeviceLine(2), "2 rassen op deze tablet.");
  assert.match(filled, /2 rassen op deze tablet/);
  assert.equal(filled.includes("empty-go"), false);
  assert.match(filled, /Bewaar/);
  assert.match(filled, /Vergelijk/);
});

test("photos keep their real size and the player rejects a bad range", () => {
  assert.deepEqual(photoSize("/horses/fjord.jpg"), { width: 1728, height: 1152 });
  assert.deepEqual(photoSize("/horses/weide.jpg"), { width: 1792, height: 1008 });
  assert.deepEqual(photoSet("/horses/fjord.jpg"), { stem: "/horses/fjord", full: 1728, half: 864 });
  assert.deepEqual(photoSet("/horses/weide.jpg"), { stem: "/horses/weide", full: 1792, half: 896 });
  const home = renderPage(state());
  assert.match(home, /src="\/horses\/weide\.jpg"[^>]*width="1792"/);
  assert.match(home, /type="image\/avif"/);
  assert.match(home, /type="image\/webp"/);
  assert.match(home, /sizes="/);
  assert.match(home, /fetchpriority="high"/);
  const list = renderPage(state({ path: "/rassen" }));
  assert.match(list, /src="\/horses\/ardenner\.jpg"[^>]*width="1728"[^>]*loading="eager"/);
  assert.match(list, /aria-labelledby="naam-ardenner maat-ardenner herkomst-ardenner kort-ardenner"/);
  const later = [...list.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
  assert.ok(later.some((tag) => tag.includes('loading="lazy"')));
  assert.equal(list.includes('fetchpriority="low"'), false);
  assert.deepEqual(videoRangePlan(1000, null), { status: 200, start: 0, end: 999, total: 1000 });
  assert.deepEqual(videoRangePlan(1000, "bytes=0-99"), { status: 206, start: 0, end: 99, total: 1000 });
  assert.deepEqual(videoRangePlan(1000, "bytes=1000-"), { status: 416, start: 0, end: 0, total: 1000 });
  assert.equal(videoRangePlan(0, "bytes=0-1").status, 416);
});

test("overlapping body dots use the nearer point, and the name chip keeps focus", () => {
  assert.equal(nearestHotspot([{ id: "neus", x: 14, y: 45 }, { id: "mond", x: 15, y: 42 }], 14, 45), "neus");
  assert.equal(nearestHotspot([{ id: "neus", x: 14, y: 45 }, { id: "mond", x: 15, y: 42 }], 15, 42), "mond");
  assert.equal(nearestHotspot([], 0, 0), null);
  const body = renderPage(state({ path: "/lichaam" }));
  assert.equal((body.match(/data-focus-key="body-oog"/g) ?? []).length, 1);
  assert.match(body, /data-focus-key="body-chip-oog"/);
  assert.match(body, /width="1728"/);
  assert.match(body, /height="1152"/);
  const neus = site.body.find((item) => item.id === "neus");
  const mond = site.body.find((item) => item.id === "mond");
  assert.equal(neus.name, "Neus en reuk");
  assert.equal(mond.name, "Mond en tanden");
  assert.ok(Math.hypot(neus.x - mond.x, neus.y - mond.y) >= 8);
  assert.match(body, /left:16%/);
  assert.match(body, /top:26%/);
  assert.match(body, /left:18%/);
  assert.match(body, /top:34%/);
  const quiz = renderPage(state({ path: "/check" }));
  assert.match(quiz, /data-focus-key="vraag-titel"/);
  assert.match(quiz, /tabindex="-1"/);
  assert.match(body, /width="3rem"|class="hotspot /);
});

test("new chapters, quiz modes and the random breed button render", () => {
  const gear = renderPage(state({ path: "/uitrusting" }));
  assert.match(gear, /Hoofdstel/);
  assert.match(gear, /Rijhelm/);
  assert.match(gear, /Korte ronde|Alles/);
  const onlyHead = renderPage(state({ path: "/uitrusting", gearCat: "hoofd" }));
  assert.match(onlyHead, /Bitloos/);
  assert.equal(onlyHead.includes("Westernzadel"), false);
  const disciplines = renderPage(state({ path: "/disciplines" }));
  assert.match(disciplines, /Dressuur/);
  assert.match(disciplines, /href="\/rassen\?ras=bwp"/);
  assert.match(disciplines, /href="\/rassen\?ras=connemara-pony"/);
  const gaits = renderPage(state({ path: "/gangen", gaitId: "tolt" }));
  assert.match(gaits, /Tölt/);
  assert.match(gaits, /Telgang/);
  const body = renderPage(state({ path: "/lichaam" }));
  assert.match(body, /Zintuigen-overzicht/);
  assert.match(body, /350 graden/);
  assert.equal((body.match(/class="hotspot/g) ?? []).length, 12);
  assert.equal(site.body.length, 14);
  const care = renderPage(state({ path: "/verzorging" }));
  assert.match(care, /Poetsen stap voor stap/);
  assert.match(care, /Hoefverzorging en de hoefsmid/);
  assert.match(care, /Voeding, ruwvoer en water/);
  const quiz = renderPage(state({ path: "/check", quizMode: "kort" }));
  assert.match(quiz, /Korte ronde \(10 vragen\)/);
  assert.match(quiz, /Vraag 1 van 10/);
  const all = renderPage(state({ path: "/check", quizMode: "alle" }));
  assert.match(all, /Vraag 1 van 30/);
  const rassen = renderPage(state({ path: "/rassen" }));
  assert.match(rassen, /Verras me/);
  assert.equal(site.facts.length, 40);
  assert.equal(site.glossary.length, 55);
  assert.equal(site.quiz.length, 30);
  assert.ok(site.learn.some((item) => item.to === "/uitrusting"));
  assert.ok(site.learn.some((item) => item.to === "/disciplines"));
  const detail = renderPage(state({ path: "/rassen", filters: { ...empty, ras: "marwari" } }));
  assert.match(detail, /Virendra Kankariya/);
  assert.match(detail, /Public domain/);
  assert.match(detail, /commons.wikimedia.org/);
});

test("a full tablet keeps the old favourites record", () => {
  const memory = new Map();
  let fail = false;
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      if (fail) throw new Error("quota");
      memory.set(key, value);
    },
    removeItem: (key) => memory.delete(key),
  };
  const store = createStore(storage);
  store.toggleSaved("fjord");
  assert.equal(store.failed(), false);
  fail = true;
  assert.deepEqual(store.toggleSaved("haflinger"), ["fjord"]);
  assert.equal(store.failed(), true);
  assert.deepEqual(JSON.parse(storage.getItem("paarden-gids")).state.saved, ["fjord"]);
  assert.deepEqual(store.setCompare(["haflinger"]), []);
  assert.equal(storage.getItem("paarden-gids-vergelijk"), null);
  assert.equal(store.setTextSize("groot"), "gewoon");
  assert.equal(storage.getItem("paarden-gids-voorkeur"), null);
  fail = false;
  assert.deepEqual(store.toggleSaved("haflinger"), ["fjord", "haflinger"]);
  assert.equal(store.failed(), false);
  assert.deepEqual(JSON.parse(storage.getItem("paarden-gids")), {
    state: { saved: ["fjord", "haflinger"], answers: {} },
    version: 0,
  });
});

test("tablet shell keeps large targets and shows the swipe line only when needed", async () => {
  const css = await readFile(new URL("../app.css", import.meta.url), "utf8");
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(css, /input\[type="search"\]/);
  assert.match(css, /\.type-size button \{[^}]*min-height: var\(--tap\)/);
  assert.match(css, /\.type-size button \{ min-width: 2\.75rem; min-height: 2\.75rem; \}/);
  assert.match(css, /\.cards \.photo-frame \{[^}]*height: 7\.5rem/);
  assert.match(css, /\.chips \{ flex-wrap: wrap; overflow: visible; \}/);
  assert.match(css, /\.cmp-hint\.is-needed/);
  assert.match(css, /body\[data-page="\/favorieten"\] \.card-actions \{ flex-wrap: nowrap; \}/);
  assert.match(css, /\.hotspot-on, \.hotspot:focus-visible \{ z-index: 2; \}/);
  assert.match(css, /\.brand a \{[^}]*min-height: 2\.75rem/);
  assert.match(css, /repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /#offline, #update, #link-note \{ flex-shrink: 0; \}/);
  assert.equal(css.includes("margin-top: 5.5rem"), false);
  assert.match(html, /modulepreload/);
  assert.match(html, /src\/render\.js/);
  assert.match(html, /weide-896\.avif/);
  assert.equal(html.includes("user-scalable=no"), false);
  assert.equal(html.includes("maximum-scale"), false);
  assert.match(html, /aria-label="A, kleine tekst"/);
  assert.match(html, /fonts\/source-sans-3\.woff2/);
  assert.match(html, /fonts\/fraunces\.woff2/);
  assert.match(html, /class="brand-title"/);
  assert.match(html, /class="brand-tag"/);
  assert.match(html, /content\/site\.json/);
  assert.match(html, /interactive-widget=resizes-content/);
  assert.match(html, /aria-label="Nieuwere gids"/);
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /nearestHotspot/);
  assert.match(app, /warm-cache/);
  assert.match(app, /shellCopy\.saveFailed/);
  assert.match(app, /shellCopy\.updateMissing/);
  assert.match(app, /is-needed/);
});
