import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import site from "../content/site.json" with { type: "json" };
import { formatErrors, validateFile, validateImport, vocabFromSite } from "../tools/validate-import.mjs";

const vocab = vocabFromSite(site);

function breed(over = {}) {
  return {
    slug: "voorbeeld-slug",
    name: "Voorbeeldnaam",
    english: "Example name",
    regions: ["België"],
    origin: "Vervang door de herkomst.",
    size: "middel",
    height: "000–000 cm",
    weight: "000–000 kg",
    colors: "Vervang door de kleuren.",
    colorTags: ["vos"],
    temperament: "Vervang door het karakter.",
    tempTag: "rustig",
    uses: "Vervang door het gebruik.",
    useTags: ["vrije tijd"],
    summary: "Vervang deze zin. Dit is geen raspagina.",
    paragraphs: ["Vervang deze alinea. Dit is geen raspagina."],
    anecdotes: ["Vervang dit verhaal. Dit is geen raspagina."],
    facts: ["Vervang dit weetje. Dit is geen raspagina."],
    imageAlt: "Beschrijf de foto in een korte zin.",
    ...over,
  };
}

function lines(data, options) {
  return formatErrors(validateImport(data, { vocab, ...options }).errors);
}

test("the example file and the published breeds match the import format", async () => {
  const hash = createHash("sha256").update(JSON.stringify(site.breeds.slice(0, 33))).digest("hex");
  assert.equal(hash, "1ff0649bd800b3dc5a3474dfbbc38579ea299137eb1767d27574f9eb5f612888");
  assert.equal(site.breeds.length, 44);
  const example = validateFile(new URL("../content/import.example.json", import.meta.url));
  assert.deepEqual(example.errors, []);
  const published = validateImport(site, { vocab, checkPhotos: true, photoExists: () => true });
  assert.equal(published.ok, true);
  const onDisk = validateFile(new URL("../content/site.json", import.meta.url), { checkPhotos: true });
  assert.equal(onDisk.ok, true, formatErrors(onDisk.errors).join("\n"));
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.equal(app.includes("import.example"), false);
  assert.equal(sw.includes("import.example"), false);
});

test("the validator names the broken field in Dutch", () => {
  const badSlug = lines({ formaat: "paarden-gids-rassen", versie: 1, rassen: [breed({ slug: "Fjord" })] });
  assert.ok(badSlug.some((line) => line.includes('rassen[0].slug: De slug moet kleine letters, cijfers en streepjes zijn, zoals "voorbeeld-slug". Nu staat er "Fjord".')));
  const badSize = lines({ formaat: "paarden-gids-rassen", versie: 1, rassen: [breed({ size: "pony" })] });
  assert.ok(badSize.some((line) => line.startsWith("rassen[0].size: Kies een grootte: klein, middel, groot, zwaar.")));
  const badRegion = lines({ formaat: "paarden-gids-rassen", versie: 1, rassen: [breed({ regions: ["IJsland"] })] });
  assert.ok(badRegion.some((line) => line.includes('rassen[0].regions[0]: "IJsland" staat niet bij de streken.')));
  const duplicate = lines({
    formaat: "paarden-gids-rassen",
    versie: 1,
    rassen: [breed(), breed({ name: "Tweede voorbeeld" })],
  });
  assert.ok(duplicate.some((line) => line.includes("rassen[1].slug: De slug \"voorbeeld-slug\" staat ook bij rassen[0].")));
  const hint = lines({ formaat: "paarden-gids-rassen", versie: 1, rassen: [breed({ hoogte: "150 cm" })] });
  assert.ok(hint.some((line) => line.includes('rassen[0].hoogte: Dit veld hoort niet in het formaat. Gebruik "height".')));
  const version = lines({ formaat: "paarden-gids-rassen", versie: "1", rassen: [breed()] });
  assert.ok(version.some((line) => line.includes("versie: Dit moet het getal 1 zijn, zonder aanhalingstekens.")));
  const empty = lines({ formaat: "paarden-gids-rassen", versie: 1, rassen: [] });
  assert.ok(empty.some((line) => line.includes("rassen: De lijst is leeg.")));
  const missingPhoto = lines(
    { formaat: "paarden-gids-rassen", versie: 1, rassen: [breed()] },
    { checkPhotos: true, photoExists: () => false },
  );
  assert.ok(missingPhoto.some((line) => line.includes("De foto horses/voorbeeld-slug.jpg ontbreekt.")));
  const feather = validateImport(
    { formaat: "paarden-gids-rassen", versie: 1, rassen: [breed({ feather: "Weinig behang" })] },
    { vocab },
  );
  assert.equal(feather.ok, true);
});

test("the command prints Dutch errors and does not write the gids", async () => {
  const before = await readFile(new URL("../content/site.json", import.meta.url));
  const root = fileURLToPath(new URL("..", import.meta.url));
  const dir = await mkdtemp(join(tmpdir(), "paarden-import-"));
  const broken = join(dir, "kapot.json");
  await writeFile(broken, "{");
  const result = spawnSync(process.execPath, ["tools/validate-import.mjs", broken], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /geen geldige JSON/);
  assert.match(result.stderr, /komma/);
  const ok = spawnSync(process.execPath, ["tools/validate-import.mjs", "content/import.example.json"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /In orde: content\/import\.example\.json/);
  const photos = spawnSync(process.execPath, ["tools/validate-import.mjs", "content/import.example.json", "--fotos"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(photos.status, 1);
  assert.match(photos.stderr, /horses\/voorbeeld-slug\.jpg ontbreekt/);
  const after = await readFile(new URL("../content/site.json", import.meta.url));
  assert.equal(Buffer.compare(before, after), 0);
});
