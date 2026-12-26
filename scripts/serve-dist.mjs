#!/usr/bin/env bun
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../dist",
);
const port = Number(process.env.PORT ?? 4321);
const host = process.env.HOST ?? "127.0.0.1";
const mimeTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".gif", "image/gif"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".map", "application/json; charset=utf-8"],
  [".md", "text/plain; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".wasm", "application/wasm"],
  [".webp", "image/webp"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
  [".xml", "application/xml; charset=utf-8"],
]);

function resolveFilePath(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.split("?")[0]);
  } catch {
    return null;
  }

  const candidate = path.resolve(rootDir, `.${pathname}`);
  if (candidate !== rootDir && !candidate.startsWith(`${rootDir}${path.sep}`)) {
    return null;
  }

  try {
    if (fs.statSync(candidate).isDirectory()) {
      const indexPath = path.join(candidate, "index.html");
      return fs.existsSync(indexPath) ? indexPath : null;
    }
    if (fs.statSync(candidate).isFile()) return candidate;
  } catch {
    const indexPath = path.join(candidate, "index.html");
    return fs.existsSync(indexPath) ? indexPath : null;
  }

  return null;
}

function sendFile(response, filePath, statusCode) {
  const contentType =
    mimeTypes.get(path.extname(filePath).toLowerCase()) ??
    "application/octet-stream";
  response.writeHead(statusCode, { "content-type": contentType });
  fs.createReadStream(filePath).pipe(response);
}

const server = http.createServer((request, response) => {
  const method = request.method ?? "GET";
  if (method !== "GET" && method !== "HEAD") {
    response.writeHead(405, { "content-type": "text/plain; charset=utf-8" });
    response.end("Method not allowed");
    return;
  }

  const filePath = resolveFilePath(request.url ?? "/");
  if (!filePath) {
    const notFoundPath = path.join(rootDir, "404.html");
    if (fs.existsSync(notFoundPath)) {
      sendFile(response, notFoundPath, 404);
    } else {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found");
    }
    return;
  }

  if (method === "HEAD") {
    const contentType =
      mimeTypes.get(path.extname(filePath).toLowerCase()) ??
      "application/octet-stream";
    response.writeHead(200, { "content-type": contentType });
    response.end();
    return;
  }

  sendFile(response, filePath, 200);
});

server.listen(port, host, () => {
  console.log(`Static server running at http://${host}:${port}`);
});
