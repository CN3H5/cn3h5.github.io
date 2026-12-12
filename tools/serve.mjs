#!/usr/bin/env node
// Local preview server for the static site.
//
// GitHub Pages runs Jekyll, so `study-files.json` is a Liquid template there.
// A plain static server would hand that template to the browser verbatim and the
// library would fall back to the folder picker. This server renders the same
// JSON index from disk instead, so `http://127.0.0.1:8787/` behaves like the
// deployed site without touching any committed file.
//
// Usage: node tools/serve.mjs [--port 8787] [--updates-demo]

import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const indexFiles = ["studyfile", "study-files"];

const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".woff2": "font/woff2",
};

const updatesDemo = process.argv.includes("--updates-demo");
const portArg = process.argv.indexOf("--port");
const port = Number(portArg > -1 ? process.argv[portArg + 1] : process.env.PORT || 8787);

// Mirrors the Liquid template in study-files.json: static files under the
// library folders, skipping dot/underscore entries the way Jekyll does.
async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name.startsWith("_")) continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      paths.push(...(await walk(full)));
    } else if (entry.isFile()) {
      paths.push("/" + full.slice(root.length + 1).split(sep).join("/"));
    }
  }

  return paths;
}

async function listFolder(name) {
  try {
    return await walk(join(root, name));
  } catch {
    return [];
  }
}

async function renderIndex() {
  const lists = await Promise.all(indexFiles.map(listFolder));
  return JSON.stringify(lists.flat(), null, 2);
}

// Same shape as the Liquid template in music.json: one top-level markdown file
// per song, Music/<song>.md.
async function renderMusicIndex() {
  const files = await listFolder("Music");
  return JSON.stringify(files.filter(path => /^\/Music\/[^/]+\.md$/iu.test(path)), null, 2);
}

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, `http://${request.headers.host}`);
  const send = (status, body, headers = {}) => {
    response.writeHead(status, { "cache-control": "no-store", ...headers });
    response.end(body);
  };

  try {
    if (pathname === "/updates.json") {
      const posts = updatesDemo ? null : (await listFolder("Daily")).filter(path => /^\/Daily\/[^/]+\/post\.md$/u.test(path));
      const body = updatesDemo ? await readFile(join(root, ".preview", "updates-demo.json")) : JSON.stringify({ posts });
      send(200, body, { "content-type": types[".json"] });
      return;
    }
    if (pathname === "/study-files.json") {
      send(200, await renderIndex(), { "content-type": types[".json"] });
      return;
    }
    if (pathname === "/music.json") {
      send(200, await renderMusicIndex(), { "content-type": types[".json"] });
      return;
    }

    const decoded = decodeURIComponent(pathname);
    const target = resolve(root, "." + decoded);
    if (target !== root && !target.startsWith(root + sep)) {
      send(403, "Forbidden");
      return;
    }

    if (/^\/(introduction|study-files|widgets|updates)\/?$/.test(decoded)) {
      const html = await readFile(join(root, "index.html"), "utf8");
      send(200, html.replace("<head>", '<head><base href="/">'), { "content-type": types[".html"] });
      return;
    }
    let file = target;
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    send(200, body, {
      "content-type": types[extname(file).toLowerCase()] || "application/octet-stream",
    });
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      send(404, "Not found");
      return;
    }
    send(500, String(error));
  }
});

server.on("error", error => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is busy. Try: node tools/serve.mjs --port ${port + 1}`);
    process.exit(1);
  }
  throw error;
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Preview: http://127.0.0.1:${port}/`);
});
