// Checks a breed-import file. It does not write the gids and it does not add photos.
// Dutch messages name the field, so the content owner can fix the file.
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import site from "../content/site.json" with { type: "json" };

const BREED_KEYS = [
  "slug",
  "name",
  "english",
  "regions",
  "origin",
  "size",
  "height",
  "weight",
  "colors",
  "colorTags",
  "temperament",
  "tempTag",
  "uses",
  "useTags",
  "feather",
  "summary",
  "paragraphs",
  "anecdotes",
  "facts",
  "imageAlt",
];

const FIELD_HINTS = {
  hoogte: "height",
  gewicht: "weight",
  naam: "name",
  kleur: "colors",
  kleuren: "colors",
  herkomst: "origin",
  streek: "regions",
  streken: "regions",
  karakter: "temperament",
  gebruik: "uses",
  weetjes: "facts",
  verhalen: "anecdotes",
  tekst: "paragraphs",
  alinea: "paragraphs",
  foto: "imageAlt",
  engels: "english",
  engelseNaam: "english",
  slugnaam: "slug",
};

export function vocabFromSite(source = site) {
  const ids = (key) => (source.filters?.[key] ?? []).map((item) => item.id);
  return {
    regions: [...(source.regionOrder ?? [])],
    sizes: Object.keys(source.sizeLabels ?? {}),
    colors: ids("kleur"),
    uses: ids("gebruik"),
    temps: ids("karakter"),
  };
}

export function formatErrors(errors) {
  return errors.map((error) => (error.path ? `${error.path}: ${error.message}` : error.message));
}

export function validateImport(data, { vocab = vocabFromSite(), checkPhotos = false, photoExists = () => true } = {}) {
  const errors = [];
  const push = (path, message) => errors.push({ path, message });

  if (data == null || typeof data !== "object" || Array.isArray(data)) {
    push("", "Het bestand moet een object zijn. Een losse lijst of een lege waarde kan de gids niet lezen.");
    return { ok: false, errors };
  }

  const hasImport = "rassen" in data || "formaat" in data || "versie" in data;
  const hasSnapshot = "breeds" in data;
  if (hasImport && hasSnapshot) {
    push("", "Gebruik of het veld rassen, of het veld breeds. Niet allebei in hetzelfde bestand.");
    return { ok: false, errors };
  }
  if (!hasImport && !hasSnapshot) {
    push("", "Het bestand heeft geen rassen. Verwacht een importbestand met rassen, of de gids met breeds.");
    return { ok: false, errors };
  }

  if (hasImport) {
    for (const key of Object.keys(data)) {
      if (key !== "formaat" && key !== "versie" && key !== "rassen") {
        push(key, "Dit veld hoort niet in het importbestand. Gebruik formaat, versie en rassen.");
      }
    }
    if (data.formaat !== "paarden-gids-rassen") {
      const shown = JSON.stringify(data.formaat ?? "");
      push("formaat", `Dit moet "paarden-gids-rassen" zijn. Nu staat er ${shown}.`);
    }
    if (data.versie !== 1) {
      if (typeof data.versie === "string") {
        push("versie", `Dit moet het getal 1 zijn, zonder aanhalingstekens. Nu staat er ${JSON.stringify(data.versie)}.`);
      } else {
        push("versie", `Dit moet 1 zijn. Dit bestand heeft versie ${JSON.stringify(data.versie ?? null)}. De uitleg staat in docs/content-import.md.`);
      }
    }
    if (!("rassen" in data)) {
      push("rassen", "De lijst met rassen ontbreekt.");
    } else if (!Array.isArray(data.rassen)) {
      push("rassen", "Dit moet een lijst van rassen zijn.");
    } else if (data.rassen.length === 0) {
      push("rassen", "De lijst is leeg. Zet minstens één ras in het bestand.");
    } else {
      checkBreeds(data.rassen, "rassen", vocab, checkPhotos, photoExists, push);
    }
  } else if (!Array.isArray(data.breeds)) {
    push("breeds", "Dit moet een lijst van rassen zijn.");
  } else if (data.breeds.length === 0) {
    push("breeds", "De lijst is leeg. Zet minstens één ras in het bestand.");
  } else {
    checkBreeds(data.breeds, "breeds", vocab, checkPhotos, photoExists, push);
  }

  return { ok: errors.length === 0, errors };
}

function checkBreeds(breeds, key, vocab, checkPhotos, photoExists, push) {
  const seen = new Map();
  breeds.forEach((breed, index) => {
    const path = `${key}[${index}]`;
    if (breed == null || typeof breed !== "object" || Array.isArray(breed)) {
      push(path, "Een ras moet een object zijn, met de velden uit docs/content-import.md.");
      return;
    }
    for (const field of Object.keys(breed)) {
      if (!BREED_KEYS.includes(field)) {
        const hint = FIELD_HINTS[field];
        push(
          `${path}.${field}`,
          hint
            ? `Dit veld hoort niet in het formaat. Gebruik "${hint}".`
            : "Dit veld hoort niet in het formaat. De lijst staat in docs/content-import.md.",
        );
      }
    }
    const slug = needText(breed, "slug", path, "De slug", push);
    if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      push(`${path}.slug`, `De slug moet kleine letters, cijfers en streepjes zijn, zoals "voorbeeld-slug". Nu staat er ${JSON.stringify(slug)}.`);
    } else if (slug && seen.has(slug)) {
      push(`${path}.slug`, `De slug ${JSON.stringify(slug)} staat ook bij ${seen.get(slug)}. Elke slug mag maar één keer voorkomen.`);
    } else if (slug) {
      seen.set(slug, path);
    }
    needText(breed, "name", path, "De naam", push);
    needText(breed, "english", path, "De Engelse naam", push);
    needText(breed, "origin", path, "De herkomst", push);
    const size = needText(breed, "size", path, "De grootte", push);
    if (size && !vocab.sizes.includes(size)) {
      push(`${path}.size`, `Kies een grootte: ${vocab.sizes.join(", ")}. Nu staat er ${JSON.stringify(size)}.`);
    }
    needText(breed, "height", path, "De schofthoogte", push);
    needText(breed, "weight", path, "Het gewicht", push);
    needText(breed, "colors", path, "De kleur", push);
    needChoice(breed, "tempTag", path, "De karaktercode", vocab.temps, push);
    needText(breed, "temperament", path, "Het karakter", push);
    needText(breed, "uses", path, "Het gebruik", push);
    needText(breed, "summary", path, "De korte tekst", push);
    needText(breed, "imageAlt", path, "De fotobeschrijving", push);
    if ("feather" in breed) {
      if (typeof breed.feather !== "string" || !breed.feather.trim()) {
        push(`${path}.feather`, "Het behang moet tekst zijn, of laat het veld weg.");
      }
    }
    needList(breed, "regions", path, "De streken", push, (item, itemPath) => {
      if (typeof item !== "string" || !item.trim()) {
        push(itemPath, "Een streek moet tekst zijn.");
        return;
      }
      if (!vocab.regions.includes(item)) {
        push(itemPath, `${JSON.stringify(item)} staat niet bij de streken. Kies een van: ${vocab.regions.join(", ")}.`);
      }
    });
    needCodes(breed, "colorTags", path, "De kleurcodes", vocab.colors, push);
    needCodes(breed, "useTags", path, "De gebruikscodes", vocab.uses, push);
    needSentences(breed, "paragraphs", path, "De alinea's", push);
    needSentences(breed, "anecdotes", path, "De verhalen", push);
    needSentences(breed, "facts", path, "De weetjes", push);
    if (checkPhotos && slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !photoExists(slug)) {
      push(path, `De foto horses/${slug}.jpg ontbreekt. Zet de foto daar, of laat --fotos weg tot de foto er is.`);
    }
  });
}

function needText(obj, key, path, label, push) {
  if (!(key in obj)) {
    push(`${path}.${key}`, `${label} ontbreekt.`);
    return "";
  }
  if (typeof obj[key] !== "string") {
    push(`${path}.${key}`, `${label} moet tekst zijn.`);
    return "";
  }
  const value = obj[key].trim();
  if (!value) push(`${path}.${key}`, `${label} is leeg.`);
  return value;
}

function needChoice(obj, key, path, label, allowed, push) {
  const value = needText(obj, key, path, label, push);
  if (value && !allowed.includes(value)) {
    push(`${path}.${key}`, `Kies een van: ${allowed.join(", ")}. Nu staat er ${JSON.stringify(value)}.`);
  }
}

function needList(obj, key, path, label, push, checkItem) {
  if (!(key in obj)) {
    push(`${path}.${key}`, `${label} ontbreken.`);
    return;
  }
  if (!Array.isArray(obj[key])) {
    push(`${path}.${key}`, `${label} moeten een lijst zijn.`);
    return;
  }
  if (obj[key].length === 0) {
    push(`${path}.${key}`, `${label} zijn leeg. Zet minstens één item in de lijst.`);
    return;
  }
  obj[key].forEach((item, index) => checkItem(item, `${path}.${key}[${index}]`));
}

function needCodes(obj, key, path, label, allowed, push) {
  needList(obj, key, path, label, push, (item, itemPath) => {
    if (typeof item !== "string" || !item.trim()) {
      push(itemPath, "Een code moet tekst zijn.");
      return;
    }
    if (!allowed.includes(item)) {
      push(itemPath, `${JSON.stringify(item)} staat niet in de lijst. Kies een van: ${allowed.join(", ")}.`);
    }
  });
}

function needSentences(obj, key, path, label, push) {
  needList(obj, key, path, label, push, (item, itemPath) => {
    if (typeof item !== "string") {
      push(itemPath, "Dit moet een zin zijn, zonder extra opmaak.");
      return;
    }
    if (!item.trim()) push(itemPath, "Deze zin is leeg.");
  });
}

function photoOnDisk(slug) {
  return existsSync(new URL(`../horses/${slug}.jpg`, import.meta.url));
}

function failJson(error) {
  const position = /position (\d+)/i.exec(error?.message ?? "");
  const where = position ? ` (plek ${position[1]})` : "";
  return `Het bestand is geen geldige JSON${where}. Kijk of een komma, een aanhalingsteken of een haak ontbreekt.`;
}

export function validateFile(file, { checkPhotos = false } = {}) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return { ok: false, errors: [{ path: "", message: `Het bestand is niet gevonden: ${file}` }] };
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { ok: false, errors: [{ path: "", message: failJson(error) }] };
  }
  return validateImport(data, { checkPhotos, photoExists: photoOnDisk });
}

function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== "--fotos");
  const checkPhotos = process.argv.includes("--fotos");
  const file = args[0];
  if (!file) {
    console.error("Gebruik: node tools/validate-import.mjs <bestand.json> [--fotos]");
    process.exit(1);
  }
  const result = validateFile(file, { checkPhotos });
  if (!result.ok) {
    for (const line of formatErrors(result.errors)) console.error(line);
    process.exit(1);
  }
  console.log(`In orde: ${file}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
