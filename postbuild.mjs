import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const write = (name, s) => writeFileSync("dist/" + name, s);
const read = (name) => readFileSync("dist/" + name);
write(
  "index.html",
  read("index.html")
    .toString()
    .replace(
      "<head>",
      '<head><meta http-equiv="Content-Security-Policy" content="connect-src \'none\'"/>',
    ),
);
const site = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : "";
if (site) {
  if (!site.startsWith("https://"))
    throw Error("Use an HTTPS origin for SITE_URL.");
  write(
    "index.html",
    read("index.html")
      .toString()
      .replace(
        "</head>",
        `<link rel="canonical" href="${site}/"/><meta property="og:url" content="${site}/"/><meta property="og:image" content="${site}/social.png"/></head>`,
      ),
  );
  write(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}/</loc></url></urlset>`,
  );
}
write(
  "robots.txt",
  "User-agent: *\nAllow: /\n" +
    (site ? "Sitemap: " + site + "/sitemap.xml\n" : ""),
);
const files = [
  "index.html",
  "mark.svg",
  ...readdirSync("dist/assets").map((n) => "assets/" + n),
];
const hash = createHash("sha256");
for (const f of files) hash.update(read(f));
const version = "apv-shell-" + hash.digest("hex").slice(0, 14);
write(
  "sw.js",
  `
const version=${JSON.stringify(version)},files=${JSON.stringify(files.map((f) => "/" + f))}
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith('apv-shell-')&&n!==version).map(n=>caches.delete(n)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
const u=new URL(e.request.url)
if(e.request.method!=='GET'||u.origin!==location.origin)return
const path=u.pathname==='/'?'/index.html':u.pathname
if(files.includes(path))e.respondWith(caches.open(version).then(c=>c.match(path)).then(r=>r||fetch(e.request)))
})`,
);
