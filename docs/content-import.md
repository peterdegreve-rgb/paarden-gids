# Rassen importeren

Dit bestand is voor de inhoud. De app leest het nog niet. `content/import.example.json` is een leeg voorbeeld, geen ras. De gids zelf blijft `content/site.json`. De validator schrijft niets en zet geen foto's op de tablet.

Vragen over de kaart, het aantal rassen, Engelse hoofdstukken, nieuwe video's en foto's bij legendes blijven bij de inhoud. Die horen niet in dit importbestand. De open keuzes voor de schil staan in `src/product.js`. Daar is nog niets beslist.

## Bestand

```json
{
  "formaat": "paarden-gids-rassen",
  "versie": 1,
  "rassen": []
}
```

`formaat` is exact `paarden-gids-rassen`. `versie` is het getal `1`, zonder aanhalingstekens. `rassen` is een lijst. Eén ras is één object. De veldnamen zijn dezelfde als in `content/site.json`, zodat een goedgekeurd ras later in die lijst kan.

## Velden van één ras

Verplicht:

| Veld | Wat erin staat |
| --- | --- |
| `slug` | Kleine letters, cijfers en streepjes. Bijvoorbeeld `voorbeeld-slug`. Dit wordt het adres van de foto: `horses/<slug>.jpg`. |
| `name` | Naam in het Nederlands. |
| `english` | Engelse naam. De schil beslist nog waar die zichtbaar is. |
| `regions` | Lijst van streken. Minstens één. |
| `origin` | Herkomst in een zin. |
| `size` | Eén code: `klein`, `middel`, `groot` of `zwaar`. |
| `height` | Schofthoogte, als tekst. |
| `weight` | Gewicht, als tekst. |
| `colors` | Kleuren in een zin. |
| `colorTags` | Lijst van kleurcodes. Minstens één. |
| `temperament` | Karakter in een zin. |
| `tempTag` | Eén karaktercode. |
| `uses` | Gebruik in een zin. |
| `useTags` | Lijst van gebruikscodes. Minstens één. |
| `summary` | Korte tekst. |
| `paragraphs` | Lijst van alinea's. Minstens één zin. |
| `anecdotes` | Lijst van verhalen. Minstens één zin. |
| `facts` | Lijst van weetjes. Minstens één zin. |
| `imageAlt` | Korte beschrijving van de foto. |

Niet verplicht: `feather`. Vul het alleen in als je iets over het behang wil zeggen, anders laat je het veld weg.

Een zin is tekst. Geen vet, geen HTML, geen genest object.

## Codes die de gids al kent

Streken: België, Nederland, Duitsland, Frankrijk, Luxemburg, Wereld.

Grootte: `klein`, `middel`, `groot`, `zwaar`.

Kleurcodes: `vos`, `bruin`, `zwart`, `schimmel`, `bont`, `gespikkeld`, `wildkleur`.

Gebruikscodes: `sport`, `werk`, `mennen`, `vrije tijd`, `natuur`, `rennen`.

Karaktercodes: `rustig`, `energiek`, `gevoelig`, `zelfstandig`.

Een code die daar niet bij staat, geeft een fout. Een nieuwe streek of een nieuwe code hoort eerst in `content/site.json` (`regionOrder`, `sizeLabels` of `filters`), niet stilletjes in een ras.

## Foto

De hoofdfoto hoort naast de tekst: `horses/<slug>.jpg`. Het voorbeeld heeft bewust geen foto. Zonder `--fotos` klaagt de validator daar niet over. Met `--fotos` wel, tot het bestand er ligt.

## Nakijken

```bash
node tools/validate-import.mjs content/import.example.json
node tools/validate-import.mjs pad/naar/jouw-bestand.json
node tools/validate-import.mjs pad/naar/jouw-bestand.json --fotos
node tools/validate-import.mjs content/site.json --fotos
```

`npm run validate` doet het voorbeeld en de huidige gids met foto's.

Elke fout staat op een eigen regel. De regel begint met het veld, bijvoorbeeld `rassen[0].size`. Daarna staat in het Nederlands wat er mis is en welke waarde wel mag. Een leeg bestand, een tikfout in een veldnaam en een slug die twee keer voorkomt, krijgen ook zo'n regel. Bij een veld als `hoogte` zegt de melding dat het veld `height` heet.

De validator stopt bij fouten met exitcode 1. Een gelukt bestand eindigt met `In orde:` en het pad. Niets in `content/site.json` wordt dan aangepast.

## Wat je hier niet in zet

Hoofdstukken, beroepen, legendes, quizvragen en de kaart blijven in `content/site.json`. Dit formaat is alleen de rassenlijst. De app toont een goedgekeurd bestand pas nadat iemand het ras in die gids zet. Tot die tijd blijft de tekst die er nu staat.
