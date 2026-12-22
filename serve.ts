// Tiny static server for local play. Serves game/ only, Node stdlib only.
// Usage: node serve.ts   (PORT env overrides the default 8080)
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, 'game');
const port = Number(process.env.PORT || 8080);
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('Server error: ' + (error instanceof Error ? error.message : String(error)));
  }
});
server.listen(port, () => {
  console.log(`Lantern Bay Drift at http://localhost:${port}/`);
  console.log('Screenshot scenes: /?shot=cover  /?shot=grid  /?shot=items  /?shot=finish');
});
