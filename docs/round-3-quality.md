# Round 3 quality pass

Local shell only. Nothing was merged, deployed or published. The live site was not opened.

This branch sits on `cursor/tablet-shell-comfort-c019` (`63e30e4`). Draft PR #2 is unchanged. Breed text, `src/copy.js`, `src/product.js`, quiz questions 6–10 and the horse pictures were not changed. The locked breed-text hash still passes.

Cache name: `paarden-gids-shell-v8`.

## What changed

1. **Lighthouse and accessibility.** Card links now include the visible origin (and the English name when it is shown). Text-size buttons keep the visible “A” in the accessible name. The first breed photos on Rassen load eagerly, so the largest picture is no longer lazy. Keyboard focus on the main pane stays visible.
2. **Tablet gestures.** A sideways swipe moves between Start, Rassen, Kaart, Vergelijk and Bewaard. Swipes that start on a table, a chip row, a field, the body map, the dialog, or the screen edge stay with that control or with the browser back gesture. Pinch-zoom stays available. Nested panes no longer swallow the scroll. On a landscape tablet the Kaart buttons stay fully on screen, and the body photo keeps its 3:2 size so the dots sit on the horse.
3. **Offline.** The service worker still serves the shell for `/rassen`, `/kaart` and `/lichaam`. The meadow clip still answers byte ranges with 206, including from the cache. Photos and the clip wait until the first screen is usable. An older photo or clip can move into the new cache when the child opens the update.
4. **Lighter first load.** The local server gzips HTML, CSS, JS and JSON. The home meadow picture is discoverable before the script runs. Module files are preloaded. First-load transfer on a 1280×800 tablet went from 638,611 bytes to 409,216 bytes.
5. **Offline error.** If the text cannot load, the page shows a calm Flemish message, a way back to Start, and Opnieuw proberen, instead of a broken screen.

On a portrait phone-sized Lichaam page, the Ogen and Mond hit circles sit close together. A tap still chooses the nearer dot, and the name chips under the photo remain the sure way to pick a part. The published names and paragraphs are unchanged.

## Lighthouse, local preview

Desktop is 1280×800. Mobile is 800×1280. Scores are Performance / Accessibility.

| Route | Before desktop | After desktop | Before mobile | After mobile |
| --- | --- | --- | --- | --- |
| `/` | 72 / 100 | 78 / 100 | 79 / 100 | 86 / 100 |
| `/rassen` | 71 / 100 | 75 / 100 | 78 / 100 | 84 / 100 |
| `/kaart` | 74 / 100 | 85 / 100 | 90 / 100 | 98 / 100 |
| `/lichaam` | 74 / 100 | 84 / 100 | 88 / 100 | 97 / 96 |
| `/vergelijk` | 74 / 100 | 84 / 100 | 90 / 100 | 98 / 100 |
| `/favorieten` | 74 / 100 | 84 / 100 | 90 / 100 | 98 / 100 |

## Checks

`npm test` — 28 tests, including the breed-text hash, swipe rules, MIME types, gzip and meadow ranges.

Serve a static preview, without deploying:

```
npm start
```

Then open `http://127.0.0.1:4173`. The service worker needs that local address, or another secure context.
