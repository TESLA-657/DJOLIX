import { readdir, readFile, mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PRODUCT_FIELDS = new Set(["id", "nom", "prix", "categorie", "description", "image", "disponible"]);
const CATEGORY_FIELDS = new Set(["id", "nom", "slug"]);
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

function fail(message) {
  throw new Error(message);
}

async function readJsonEntries(relativeDirectory) {
  const directory = resolve(ROOT, relativeDirectory);
  let names;
  try {
    names = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    fail(`Impossible de lire ${relativeDirectory}/ : ${error.message}`);
  }

  const files = names
    .filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
    .map(entry => entry.name)
    .sort((left, right) => left.localeCompare(right, "fr"));

  return Promise.all(files.map(async name => {
    const filePath = resolve(directory, name);
    let value;
    try {
      value = JSON.parse(await readFile(filePath, "utf8"));
    } catch (error) {
      fail(`JSON invalide dans ${relativeDirectory}/${name} : ${error.message}`);
    }
    if (!value || Array.isArray(value) || typeof value !== "object") {
      fail(`${relativeDirectory}/${name} doit contenir un objet JSON.`);
    }
    return { value, source: `${relativeDirectory}/${name}` };
  }));
}

function assertKnownFields(value, fields, source) {
  const unexpected = Object.keys(value).filter(key => !fields.has(key));
  if (unexpected.length) {
    fail(`${source} contient des champs non pris en charge : ${unexpected.join(", ")}.`);
  }
}

function validateUuid(value, source, field) {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    fail(`${source} : « ${field} » doit être un UUID valide.`);
  }
}

function validateRequiredText(value, source, field) {
  if (typeof value !== "string" || value.trim() === "") {
    fail(`${source} : le champ « ${field} » est obligatoire.`);
  }
}

async function validateImage(image, source) {
  validateRequiredText(image, source, "image");
  if (/^https:\/\//i.test(image)) return;
  if (/^https?:\/\//i.test(image)) {
    fail(`${source} : les images distantes doivent utiliser HTTPS.`);
  }

  const normalized = image.replace(/\\/g, "/").replace(/^\/+/, "");
  const segments = normalized.split("/");
  if (!normalized.startsWith("uploads/products/") || segments.includes("..")) {
    fail(`${source} : l’image doit être dans uploads/products/ ou être une URL HTTPS.`);
  }
  if (!IMAGE_EXTENSIONS.has(extname(normalized).toLowerCase())) {
    fail(`${source} : format d’image non pris en charge (« ${normalized} »).`);
  }

  const imagePath = resolve(ROOT, normalized);
  const uploadRoot = resolve(ROOT, "uploads", "products");
  if (!imagePath.startsWith(`${uploadRoot}${sep}`)) {
    fail(`${source} : le chemin de l’image sort du dossier uploads/products/.`);
  }
  try {
    if (!(await stat(imagePath)).isFile()) {
      fail(`${source} : le fichier image « ${normalized} » n’est pas un fichier.`);
    }
  } catch (error) {
    if (error.code === "ENOENT") {
      fail(`${source} : image introuvable « ${normalized} ».`);
    }
    throw error;
  }
}

async function main() {
  const outputDirectory = resolve(ROOT, process.argv[2] || "data");
  const [categoryEntries, productEntries] = await Promise.all([
    readJsonEntries("content/categories"),
    readJsonEntries("content/products")
  ]);

  const categoriesById = new Map();
  const categorySlugs = new Set();
  const categories = categoryEntries.map(({ value, source }) => {
    assertKnownFields(value, CATEGORY_FIELDS, source);
    validateUuid(value.id, source, "id");
    validateRequiredText(value.nom, source, "nom");
    if (typeof value.slug !== "string" || !SLUG_PATTERN.test(value.slug)) {
      fail(`${source} : « slug » doit contenir des minuscules, chiffres et tirets.`);
    }
    if (categoriesById.has(value.id)) fail(`${source} : identifiant de catégorie en double « ${value.id} ».`);
    if (categorySlugs.has(value.slug)) fail(`${source} : slug de catégorie en double « ${value.slug} ».`);
    categoriesById.set(value.id, value);
    categorySlugs.add(value.slug);
    return { id: value.id, nom: value.nom.trim(), slug: value.slug };
  });

  const productIds = new Set();
  const products = [];
  for (const { value, source } of productEntries) {
    assertKnownFields(value, PRODUCT_FIELDS, source);
    validateUuid(value.id, source, "id");
    if (productIds.has(value.id)) fail(`${source} : identifiant de produit en double « ${value.id} ».`);
    productIds.add(value.id);
    validateRequiredText(value.nom, source, "nom");
    if (!Number.isSafeInteger(value.prix) || value.prix < 0) {
      fail(`${source} : « prix » doit être un nombre entier positif en GNF.`);
    }
    if (typeof value.categorie !== "string" || !categoriesById.has(value.categorie)) {
      fail(`${source} : catégorie absente ou supprimée (« ${value.categorie || "aucune"} »). Corrigez le produit avant de publier.`);
    }
    validateRequiredText(value.description, source, "description");
    if (typeof value.disponible !== "boolean") {
      fail(`${source} : « disponible » doit être vrai ou faux.`);
    }
    await validateImage(value.image, source);
    products.push({
      id: value.id,
      nom: value.nom.trim(),
      prix: value.prix,
      categorie: value.categorie,
      description: value.description.trim(),
      image: value.image,
      disponible: value.disponible
    });
  }

  categories.sort((left, right) => left.nom.localeCompare(right.nom, "fr"));
  products.sort((left, right) => left.nom.localeCompare(right.nom, "fr"));

  await mkdir(outputDirectory, { recursive: true });
  await writeFile(resolve(outputDirectory, "products.json"), `${JSON.stringify(products, null, 2)}\n`, "utf8");
  await writeFile(resolve(outputDirectory, "categories.json"), `${JSON.stringify(categories, null, 2)}\n`, "utf8");
  console.log(`Catalogue généré : ${products.length} produits, ${categories.length} catégories (${outputDirectory}).`);
}

main().catch(error => {
  console.error(`Échec de génération du catalogue : ${error.message}`);
  process.exitCode = 1;
});
