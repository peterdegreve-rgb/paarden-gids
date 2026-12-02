// Open questions 6–10. These values are what the tablet does today.
// They are not decisions. Change a value here when someone answers the question.
// Questions 1–5 belong to the content owner and are not in this file.
//
// Question 6 is also written in index.html, manifest.webmanifest, and the
// print header in app.css, because those load before this file. The shell
// test checks that those copies still match this object.

export const product = {
  homeShortName: "Paarden",
  homeTitle: "Alles over paarden",
  compareMax: 2,
  mainNav: [
    { href: "/", label: "Start" },
    { href: "/rassen", label: "Rassen" },
    { href: "/kaart", label: "Kaart" },
    { href: "/vergelijk", label: "Vergelijk" },
    { href: "/favorieten", label: "Bewaard" },
  ],
  englishNames: {
    list: "switch",
    detail: "always",
    compare: "always",
    defaultOn: false,
    switchLabel: "Toon de Engelse naam",
  },
  favourites: {
    scope: "device",
    storageKey: "paarden-gids",
    version: 0,
  },
};

export function compareWord(max = product.compareMax) {
  if (max === 2) return "twee";
  if (max === 3) return "drie";
  return String(max);
}

export function showListEnglish(englishNamesOn) {
  if (product.englishNames.list === "always") return true;
  if (product.englishNames.list === "hidden") return false;
  return Boolean(englishNamesOn);
}

export function showDetailEnglish() {
  return product.englishNames.detail !== "hidden";
}

export function showCompareEnglish() {
  return product.englishNames.compare !== "hidden";
}
