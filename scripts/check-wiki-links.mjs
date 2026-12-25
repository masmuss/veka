import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateWikiLinks } from "../src/lib/wiki/link-validation.ts";
import { readWikiDocuments } from "../src/lib/wiki/wiki-files.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentRoot = path.resolve(__dirname, "../src/content/wiki");
const documents = readWikiDocuments(contentRoot);
const { errors, warnings } = validateWikiLinks(documents);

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
  `Wiki links OK (${documents.length} files, ${warnings.length} warning(s))`,
);
