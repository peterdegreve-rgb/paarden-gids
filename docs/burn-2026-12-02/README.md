# Burn 2 Dec 2026

Local shell only, on a tablet-sized headless browser. The live site was not opened and nothing was deployed.

Sizes are the viewport: portrait 800×1280 and landscape 1280×800. Offline shots were taken after the service worker had cached the text and the main photos, with the network then switched off. A tap on an outside link shows the line that the link needs internet.

| File | What it shows |
| --- | --- |
| `vergelijk-leeg-800x1280.png` | Compare with no breeds, portrait. Large selects and the button to the breed list. |
| `vergelijk-leeg-1280x800.png` | The same empty compare, landscape. |
| `vergelijk-fjord-haflinger-800x1280.png` | Two breeds, portrait. The swipe line sits under the table. |
| `vergelijk-fjord-haflinger-1280x800.png` | Two breeds, landscape. The swipe line is hidden because the table fits. |
| `bewaard-leeg-800x1280.png` | Empty saved list, portrait. |
| `bewaard-leeg-1280x800.png` | Empty saved list, landscape. |
| `bewaard-lijst-800x1280.png` | Two saved breeds, portrait. Buttons stack in the card. |
| `bewaard-lijst-1280x800.png` | Two saved breeds, landscape. Buttons sit next to each other. |
| `offline-800x1280.png` | Offline home, portrait, plus the outside-link line. |
| `offline-1280x800.png` | Offline home, landscape, plus the outside-link line. |

Measured in that browser: the empty-state button and the compare selects are about 59px tall. On the saved cards the Bewaren and Vergelijk buttons are about 59px tall. The update bar stayed hidden on a first open. The cache name in use was `paarden-gids-shell-v4`.
