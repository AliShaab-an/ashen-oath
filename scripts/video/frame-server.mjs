// Receives captured game frames from the browser and writes them as PNGs (for the trailer videos).
// Usage: node scripts/video/frame-server.mjs <outDir>   (listens on http://localhost:5197)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const out = path.resolve(process.argv[2] ?? 'video-frames');
fs.mkdirSync(out, { recursive: true });

http
  .createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') return res.end();
    const url = new URL(req.url ?? '/', 'http://x');
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      if (url.pathname === '/frame') {
        const i = String(url.searchParams.get('i')).padStart(5, '0');
        const b64 = body.toString().replace(/^data:image\/png;base64,/, '');
        fs.writeFileSync(path.join(out, `f${i}.png`), Buffer.from(b64, 'base64'));
      } else if (url.pathname === '/meta') {
        fs.writeFileSync(path.join(out, 'meta.json'), body);
      }
      res.end('ok');
    });
  })
  .listen(5197, () => console.log('frame server on 5197 ->', out));
