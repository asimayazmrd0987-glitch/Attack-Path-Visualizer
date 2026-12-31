import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
const rules = JSON.parse(readFileSync("vercel.json")).headers[0].headers;
const files = new Set(
  readdirSync("dist", { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) =>
      ("/" + f.parentPath.slice(4) + "/" + f.name)
        .replaceAll("\\", "/")
        .replace(/^\/+/, "/"),
    ),
);
const mime = {
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".xml": "application/xml",
  ".txt": "text/plain",
};
const port = Number(process.env.PORT || 4173);
createServer((req, res) => {
  const path =
    req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  if (!files.has(path) || !mime[extname(path)]) {
    res.writeHead(404);
    return res.end();
  }
  for (const { key, value } of rules) res.setHeader(key, value);
  res.setHeader("Content-Type", mime[extname(path)]);
  res.end(readFileSync("dist" + path));
}).listen(port, "127.0.0.1", () =>
  console.log("APV running at http://127.0.0.1:" + port),
);
