import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  NAV_ORDER_FILE,
  parseNavOrder,
  type WikiCategoryOrder,
} from "./nav-order";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

function getWikiContentRoot(): string {
  return process.env.VEKA_CONTENT_DIR
    ? path.resolve(projectRoot, process.env.VEKA_CONTENT_DIR)
    : path.resolve(projectRoot, "src/content/wiki");
}

export function readWikiNavOrder(contentRoot: string): WikiCategoryOrder {
  const filePath = path.join(contentRoot, NAV_ORDER_FILE);
  if (!fs.existsSync(filePath)) return new Map();

  let value: unknown;
  try {
    value = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`${NAV_ORDER_FILE}: invalid JSON (${reason})`, {
      cause: error,
    });
  }

  return parseNavOrder(value);
}

export function getWikiNavOrder(): WikiCategoryOrder {
  return readWikiNavOrder(getWikiContentRoot());
}
