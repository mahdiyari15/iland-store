const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || 'Mm3621Nn';
const PUBLIC_DIR = path.join(__dirname, 'iland-app');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const CATALOG_FILE = path.join(DATA_DIR, 'catalog.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

function sendJSON(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key'
  });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) reject(new Error('Payload too large'));
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(urlObj.pathname);

  // API: /api/catalog
  if (pathname === '/api/catalog' || pathname === '/.netlify/functions/catalog') {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key'
      });
      return res.end();
    }

    if (req.method === 'GET') {
      if (!fs.existsSync(CATALOG_FILE)) {
        return sendJSON(res, 404, { empty: true });
      }
      try {
        const data = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
        if (data.shop) data.shop.adminPin = '';
        return sendJSON(res, 200, data);
      } catch (e) {
        return sendJSON(res, 500, { error: 'Failed to read catalog' });
      }
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const providedKey = String(req.headers['x-admin-key'] || '').trim();
      if (!providedKey || providedKey !== ADMIN_KEY) {
        return sendJSON(res, 401, { error: 'Unauthorized: Invalid admin password' });
      }
      try {
        const raw = await readBody(req);
        const body = JSON.parse(raw);
        if (!body || !Array.isArray(body.pages)) {
          return sendJSON(res, 400, { error: 'Invalid catalog payload' });
        }
        if (body.shop) body.shop = { ...body.shop, adminPin: '' };
        body._updatedAt = new Date().toISOString();
        fs.writeFileSync(CATALOG_FILE, JSON.stringify(body), 'utf8');
        return sendJSON(res, 200, { ok: true, updatedAt: body._updatedAt });
      } catch (e) {
        return sendJSON(res, 400, { error: e.message || 'Invalid JSON' });
      }
    }

    return sendJSON(res, 405, { error: 'Method not allowed' });
  }

  // Clean redirects for legacy customer URLs
  if (pathname === '/shop' || pathname === '/shop/' || pathname === '/order.html') {
    res.writeHead(301, { Location: '/' });
    return res.end();
  }

  if (pathname === '/manage-island-3621') {
    res.writeHead(301, { Location: '/manage-island-3621/' });
    return res.end();
  }

  // Static files inside iland-app/
  if (pathname.endsWith('/')) pathname += 'index.html';
  const safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not Found');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const cacheControl = (ext === '.html' || ext === '.json' || path.basename(filePath) === 'sw.js')
    ? 'no-cache, no-store, must-revalidate'
    : 'public, max-age=86400';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Island Store server running on port ${PORT}`);
});
