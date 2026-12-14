import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 4173;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.json': 'application/manifest+json; charset=utf-8',
};

function getLanIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ name, address: net.address });
      }
    }
  }
  return ips;
}

function mediaRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || (!match[1] && !match[2])) return null;

  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return { start, end };
}

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  if (cleanUrl === '/api/network') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ port: PORT, ips: getLanIPs() }));
    return;
  }
  const filePath = path.join(__dirname, cleanUrl === '/' ? 'index.html' : cleanUrl);
  const file = filePath.startsWith(__dirname + path.sep)
    ? fs.statSync(filePath, { throwIfNoEntry: false })
    : undefined;
  if (!file?.isFile()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath);
  const size = file.size;
  const isMedia = ext === '.wav' || ext === '.mp3' || ext === '.mp4';
  const range = isMedia && req.method === 'GET' ? mediaRange(req.headers.range, size) : null;
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  };

  if (isMedia) headers['Accept-Ranges'] = 'bytes';
  if (range && range.start > range.end) {
    res.writeHead(416, { 'Content-Range': `bytes */${size}` });
    res.end();
    return;
  }
  if (range) {
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${size}`;
    headers['Content-Length'] = range.end - range.start + 1;
  } else {
    headers['Content-Length'] = size;
  }

  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD') res.end();
  else fs.createReadStream(filePath, range || undefined).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Local:   http://localhost:${PORT}`);
  const ips = getLanIPs();
  for (const ip of ips) {
    console.log(`Wi-Fi:   http://${ip.address}:${PORT} (${ip.name})`);
  }
});
