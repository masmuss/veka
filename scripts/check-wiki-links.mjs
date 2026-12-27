import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateContent } from "../src/lib/wiki/content-validation.ts";
import { validateWikiLinks } from "../src/lib/wiki/link-validation.ts";
import {
  assertKnownCategoryPaths,
  collectCategoryPaths,
} from "../src/lib/wiki/nav-order.ts";
import { readWikiNavOrder } from "../src/lib/wiki/nav-order-file.ts";
import { readWikiDocuments } from "../src/lib/wiki/wiki-files.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const contentRoot = process.env.VEKA_CONTENT_DIR
  ? path.resolve(projectRoot, process.env.VEKA_CONTENT_DIR)
  : path.resolve(projectRoot, "src/content/wiki");
const documents = readWikiDocuments(contentRoot);
const linkResult = validateWikiLinks(documents);
const contentResult = validateContent(documents);
const navOrderErrors = [];
try {
  assertKnownCategoryPaths(
    readWikiNavOrder(contentRoot),
    collectCategoryPaths(documents),
  );
} catch (error) {
  navOrderErrors.push(error instanceof Error ? error.message : String(error));
}
const errors = [
  ...linkResult.errors,
  ...contentResult.errors,
  ...navOrderErrors,
];
const warnings = [...linkResult.warnings, ...contentResult.warnings];

for (const warning of warnings) {
  console.warn(`warning: ${warning}`);
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`error: ${error}`);
  }
  process.exit(1);
}

console.log(
  `Wiki checks OK (${documents.length} files, ${warnings.length} warning(s))`,
);
