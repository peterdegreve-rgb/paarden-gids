# Content and polish, 26 December 2026

Draft branch `cursor/content-polish-6040`, based on `cursor/round-3-quality-d2f1`. Nothing was merged, deployed or published. PR #2 and PR #3 were not changed.

## Counts

| Part | Before | Now |
| --- | --- | --- |
| Rassen | 33 | 44 |
| Weetjes | 26 | 40 |
| Woordenlijst | 37 | 55 |
| Check | 18 | 30 |
| Gangen | 3 | 5 |
| Verzorging | 5 | 8 |
| Hoofdstukken in de gids | 12 | 14 |

The first 33 breed texts are unchanged. The lock test hashes those 33 breeds only.

## New breeds

Connemara pony, New Forest pony, Knabstrupper, Konik, Boulonnais, Falabella, Criollo, Paint Horse, Morgan, Marwari and Mongools paard.

Each has a local photo set: `.jpg`, `.webp`, `.avif`, `-864.webp` and `-864.avif`. The 11 new sets together are about 7.8 MB. Photographer, license and Commons source are shown on the breed page.

The Belgische rijpony is not in this pass. Wikimedia Commons, Wikidata and the breed’s Wikipedia pages have no photograph identified as that pony. A photo of another pony would be the wrong animal, so the breed was left out.

## New and deeper pages

- `/uitrusting`: hoofdstel, bit, bitloos, four saddles, dekje and singel, beenbeschermers, halster and poetstas, rijhelm and safety rules. Filter chips narrow the cards.
- `/disciplines`: dressuur, springen, eventing, mennen, western, endurance, voltige, grondwerk. Each links to breeds already in the guide.
- `/gangen`: tölt and telgang, with the same beat board as stap, draf and galop.
- `/verzorging`: poetsen stap voor stap, hoefverzorging en de hoefsmid, voeding, ruwvoer en water.
- `/lichaam`: the existing body map is unchanged. A short senses overview sits below it.
- `/check`: “Korte ronde (10 vragen)” or “Alle vragen”, with the same score and explanation.
- `/rassen`: “Verras me” opens a random breed.
- `/kaart`: the region buttons stay. A simple world map adds one pin per breed, placed by the breed’s origin.

## Offline

The service worker cache is `paarden-gids-shell-v9`. `/uitrusting` and `/disciplines` are in the shell, like the other guide pages.

## Checks

- `npm run validate` passed.
- `npm test` passed, 29 tests.
- Headless Chrome at 1280×800, 800×1280 and 390×844: no console errors, no page errors, no failed local requests, no horizontal overflow. All 44 breed photos decoded. Search, colour filter, favourites, compare, map pins, short quiz, gear filter, tölt and the senses overview were exercised.

Screenshots are in `docs/screenshots-2026-12-26/`.
