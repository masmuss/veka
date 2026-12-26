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

function collectFiles(directory, urlPrefix, files) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    const urlPath = `${urlPrefix}${entry.name}`;
    if (entry.isDirectory()) {
      collectFiles(fullPath, `${urlPath}/`, files);
    } else if (entry.isFile()) {
      files.set(urlPath, fullPath);
    }
  }
}

const files = new Map();
collectFiles(rootDir, "/", files);

function decodePathname(requestUrl) {
  try {
    return decodeURIComponent(requestUrl.split("?")[0]);
  } catch {
    return null;
  }
}

function firstBuiltFile(candidates) {
  for (const candidate of candidates) {
    const file = files.get(candidate);
    if (file) return file;
  }
  return null;
}

function findBuiltFile(pathname) {
  if (pathname.endsWith("/")) {
    return files.get(`${pathname}index.html`) ?? null;
  }
  return firstBuiltFile([pathname, `${pathname}/index.html`]);
}

function resolveFilePath(requestUrl) {
  const pathname = decodePathname(requestUrl);
  return pathname === null ? null : findBuiltFile(pathname);
}

function contentTypeFor(filePath) {
  return (
    mimeTypes.get(path.extname(filePath).toLowerCase()) ??
    "application/octet-stream"
  );
}

function sendFile(response, filePath, statusCode) {
  response.writeHead(statusCode, { "content-type": contentTypeFor(filePath) });
  fs.createReadStream(filePath).pipe(response);
}

function sendPlain(response, statusCode, message) {
  response.writeHead(statusCode, {
    "content-type": "text/plain; charset=utf-8",
  });
  response.end(message);
}

function sendNotFound(response) {
  const notFoundPath = files.get("/404.html");
  if (notFoundPath) {
    sendFile(response, notFoundPath, 404);
  } else {
    sendPlain(response, 404, "Not found");
  }
}

function sendHead(response, filePath) {
  response.writeHead(200, { "content-type": contentTypeFor(filePath) });
  response.end();
}

function isSupportedMethod(method) {
  return method === "GET" || method === "HEAD";
}

function routeRequest(response, filePath, method) {
  if (!filePath) {
    sendNotFound(response);
    return;
  }
  if (method === "HEAD") {
    sendHead(response, filePath);
    return;
  }
  sendFile(response, filePath, 200);
}

function handleRequest(request, response) {
  const method = request.method ?? "GET";
  if (!isSupportedMethod(method)) {
    sendPlain(response, 405, "Method not allowed");
    return;
  }
  routeRequest(response, resolveFilePath(request.url ?? "/"), method);
}

const server = http.createServer(handleRequest);

server.listen(port, host, () => {
  console.log(`Static server running at http://${host}:${port}`);
});
