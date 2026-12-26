// Static dev server: node tools/serve.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +process.argv[2] || 5179;
const T = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2' };
http.createServer((q, r) => { let p = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (!p.startsWith(root)) { r.writeHead(403).end(); return; } if (p.endsWith(path.sep) || p === root) p = path.join(p, 'index.html');
  fs.readFile(p, (e, b) => e ? r.writeHead(404).end('not found') : r.writeHead(200, { 'content-type': (T[path.extname(p).slice(1)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }).end(b)); }).listen(port, '127.0.0.1', () => console.log(`Aquarium at http://localhost:${port}/`));
