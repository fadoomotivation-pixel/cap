// Production server for hosting the site somewhere other than Vercel
// (Hostinger Node.js hosting, since 30 November 2026). It does exactly what
// vercel.json does and nothing more:
//
//   /dholera/airport        -> 301 to the airport guide
//   /iclock/*               -> proxied to the essl-adms Edge Function, so the
//                              attendance machine keeps posting punches to
//                              https://www.capitalbrix.co.in with no change
//                              on the device itself
//   a prerendered route     -> its dist/<route>/index.html
//   a real file in dist     -> that file
//   anything else           -> dist/app.html (the SPA shell)
//
// No dependencies: Node's own http/fs, so the host only has to run `node`.
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'dist');
const ADMS = 'https://rqgkzamuohdvttnkluzn.supabase.co/functions/v1/essl-adms';
const PORT = process.env.PORT || 3000;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.mp4': 'video/mp4', '.pdf': 'application/pdf',
};

function fileAt(p) {
  try { return statSync(p).isFile() ? p : null; } catch { return null; }
}

function serveFile(res, file, status = 200) {
  const ext = extname(file).toLowerCase();
  const headers = { 'Content-Type': TYPES[ext] || 'application/octet-stream' };
  // Vite's hashed assets never change; HTML must always be re-checked.
  headers['Cache-Control'] = file.includes(`${join(ROOT, 'assets')}`)
    ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate';
  res.writeHead(status, headers);
  createReadStream(file).pipe(res);
}

// The terminal's own request, forwarded as-is. The function answers in the
// ADMS protocol, so its status and body go straight back to the device: a
// 500 must stay a 500, or the device clears punches that were never stored.
async function proxyIclock(req, res, url) {
  const target = ADMS + url.pathname.slice('/iclock'.length) + url.search;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (!['host', 'connection', 'content-length', 'transfer-encoding'].includes(k)) headers[k] = v;
  }
  try {
    const r = await fetch(target, { method: req.method, headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body });
    const out = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'text/plain' });
    res.end(out);
  } catch (e) {
    res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end('upstream error');
  }
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { path = url.pathname; }

  if (path === '/iclock' || path.startsWith('/iclock/')) return void proxyIclock(req, res, url);

  if (path.replace(/\/$/, '') === '/dholera/airport') {
    res.writeHead(301, { Location: '/blog/dholera-international-airport' });
    return void res.end();
  }

  const safe = normalize(path).replace(/^(\.\.[/\\])+/, '');
  const base = join(ROOT, safe);
  if (!base.startsWith(ROOT)) { res.writeHead(400); return void res.end(); }

  const hit = fileAt(base) || fileAt(join(base, 'index.html')) || fileAt(`${base}.html`);
  if (hit) return void serveFile(res, hit);
  serveFile(res, join(ROOT, 'app.html'));
}).listen(PORT, () => console.log(`capital-brix serving dist on :${PORT}`));
