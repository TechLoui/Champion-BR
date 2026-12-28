'use strict';

// Servidor estático local com as rotas públicas usadas pelo Apache da Hostinger.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const root = path.resolve(__dirname, '../frontend');
const port = Number(process.env.FRONTEND_PORT || 5500);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mpeg': 'audio/mpeg',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2'
};

function publicFile(url) {
  const pathname = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  if (pathname.split('/').some(part => part.startsWith('.'))) return null;
  const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
  const target = path.resolve(root, relative);
  if (!target.startsWith(root + path.sep)) return null;
  const candidates = path.extname(target) ? [target] : [target + '.html', target];
  for (const file of candidates) {
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  }
  if (/^\/produtos\/[a-z0-9-]+\/?$/.test(pathname)) {
    return path.join(root, 'produto.html');
  }
  return null;
}

const server = http.createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }

  let file;
  try {
    file = publicFile(request.url);
  } catch {
    response.writeHead(400);
    response.end('Endereço inválido.');
    return;
  }

  const status = file ? 200 : 404;
  file ||= path.join(root, '404.html');
  response.writeHead(status, {
    'Content-Type': contentTypes[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  const stream = fs.createReadStream(file);
  stream.on('error', () => response.destroy());
  stream.pipe(response);
});

server.on('error', error => {
  console.error(`Não foi possível iniciar o frontend: ${error.message}`);
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Champion frontend: http://127.0.0.1:${port}`);
});
