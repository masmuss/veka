import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateContent } from "../src/lib/wiki/content-validation.ts";
import { validateWikiLinks } from "../src/lib/wiki/link-validation.ts";
import { readWikiDocuments } from "../src/lib/wiki/wiki-files.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const contentRoot = process.env.VEKA_CONTENT_DIR
  ? path.resolve(projectRoot, process.env.VEKA_CONTENT_DIR)
  : path.resolve(projectRoot, "src/content/wiki");
const documents = readWikiDocuments(contentRoot);
const linkResult = validateWikiLinks(documents);
const contentResult = validateContent(documents);
const errors = [...linkResult.errors, ...contentResult.errors];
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
