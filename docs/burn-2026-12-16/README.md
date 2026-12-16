# Burn 16 Dec 2026

Local shell only. The live site was not opened and nothing was deployed.

Sizes are the viewport. Portrait shots are 800×1280 and 768×1024. Landscape shots are 1280×800, plus Rassen at 1024×768 with large text, and Kaart at 1024×768. The offline shot was taken after the service worker had stored the text, the main photos and the meadow recording, with the network then switched off.

| File | What it shows |
| --- | --- |
| `home-1280x800.png` | Start, landscape. The title is a full home target. |
| `home-800x1280.png` | Start, portrait. Search, tiles and the meadow photo sit above the tab bar. |
| `rassen-800x1280.png` | Rassen, portrait. Chips wrap, including Frankrijk. |
| `rassen-768x1024.png` | Rassen on a narrow tablet. The title stays whole and the chips stay on the screen. |
| `rassen-1024x768-groot.png` | Rassen, landscape, large text. Breed cards stay inside the pane. |
| `kaart-1024x768.png` | Kaart with België chosen. Cards stay inside the pane. |
| `vergelijk-1280x800.png` | Fjord and Haflinger. The swipe line stays hidden because the table fits. |
| `bewaard-1280x800.png` | Two saved breeds. Bewaard and Vergelijk sit side by side. |
| `offline-1280x800.png` | Offline Start after the recording is stored. The line says the recording stays. |
| `lichaam-1280x800.png` | Body page. The photo uses its real size. |

Measured in that browser: the home title is at least 50px tall, chips and the save buttons are about 59px, and the breed list does not scroll sideways at 768, 800, 1024 or 1280.

## Evening, same day

The photos and the meadow recording were compressed. The pictures are the same ones. `lichaam-1280x800.png` and `lichaam-800x1280.png` show the nose and mouth dots apart. The cache name is `paarden-gids-shell-v7`.

| Media | Before | After |
| --- | --- | --- |
| JPEG, 49 photos | 34,729,697 bytes | 22,365,340 bytes |
| WebP, full width | — | 18,819,278 bytes |
| WebP, half width | — | 5,058,832 bytes |
| AVIF, full width | — | 10,087,948 bytes |
| AVIF, half width | — | 3,248,652 bytes |
| Meadow MP4 | 9,536,248 bytes | 6,879,181 bytes |
| Meadow WebM | — | 4,590,062 bytes |
