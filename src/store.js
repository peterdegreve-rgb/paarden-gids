// Same localStorage shape as the previous gids, so a list already on the tablet stays.
// { state: { saved: string[], answers: Record<string, string> }, version: 0 }
// Text size and the English-name switch live in a separate key.

import { product } from "./product.js";
import { normalizeTextSize } from "./shell.js";

export const STORE_KEY = product.favourites.storageKey;
export const COMPARE_KEY = "paarden-gids-vergelijk";
export const PREF_KEY = "paarden-gids-voorkeur";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

export function createStore(storage = memoryStorage()) {
  let writeFailed = false;

  function tryWrite(fn) {
    try {
      fn();
      writeFailed = false;
      return true;
    } catch {
      writeFailed = true;
      return false;
    }
  }

  function readRaw(key) {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function readGuide() {
    const parsed = readRaw(STORE_KEY);
    const state = parsed?.state ?? {};
    return {
      saved: Array.isArray(state.saved) ? state.saved.filter((item) => typeof item === "string") : [],
      answers: state.answers && typeof state.answers === "object" ? { ...state.answers } : {},
    };
  }

  function writeGuide(next) {
    return tryWrite(() => {
      storage.setItem(
        STORE_KEY,
        JSON.stringify({ state: { saved: next.saved, answers: next.answers }, version: product.favourites.version }),
      );
    });
  }

  function readPref() {
    const pref = readRaw(PREF_KEY) ?? {};
    return {
      englishNames: typeof pref.englishNames === "boolean" ? pref.englishNames : product.englishNames.defaultOn,
      textSize: normalizeTextSize(pref.textSize),
    };
  }

  function writePref(pref) {
    return tryWrite(() => {
      storage.setItem(
        PREF_KEY,
        JSON.stringify({
          englishNames: Boolean(pref.englishNames),
          textSize: normalizeTextSize(pref.textSize),
        }),
      );
    });
  }

  return {
    failed() {
      return writeFailed;
    },
    read() {
      const guide = readGuide();
      const compare = readRaw(COMPARE_KEY);
      const pref = readPref();
      return {
        saved: guide.saved,
        answers: guide.answers,
        compare: Array.isArray(compare) ? compare.filter((item) => typeof item === "string").slice(0, product.compareMax) : [],
        englishNames: pref.englishNames,
        textSize: pref.textSize,
      };
    },
    toggleSaved(slug) {
      const guide = readGuide();
      const saved = guide.saved.includes(slug) ? guide.saved.filter((item) => item !== slug) : [...guide.saved, slug];
      if (!writeGuide({ saved, answers: guide.answers })) return guide.saved;
      return saved;
    },
    setAnswer(id, choice) {
      const guide = readGuide();
      const answers = { ...guide.answers, [id]: choice };
      if (!writeGuide({ saved: guide.saved, answers })) return guide.answers;
      return answers;
    },
    resetAnswers() {
      const guide = readGuide();
      if (!writeGuide({ saved: guide.saved, answers: {} })) return guide.answers;
      return {};
    },
    setCompare(slugs) {
      const compare = slugs.filter((item) => typeof item === "string").slice(0, product.compareMax);
      const ok = tryWrite(() => storage.setItem(COMPARE_KEY, JSON.stringify(compare)));
      if (!ok) {
        const existing = readRaw(COMPARE_KEY);
        return Array.isArray(existing) ? existing.filter((item) => typeof item === "string").slice(0, product.compareMax) : [];
      }
      return compare;
    },
    setEnglishNames(englishNames) {
      const pref = readPref();
      if (!writePref({ ...pref, englishNames: Boolean(englishNames) })) return pref.englishNames;
      return Boolean(englishNames);
    },
    setTextSize(size) {
      const pref = readPref();
      const textSize = normalizeTextSize(size);
      if (!writePref({ ...pref, textSize })) return pref.textSize;
      return textSize;
    },
  };
}
