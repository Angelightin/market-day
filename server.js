import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/scene.js', ['scene.js', 'text/javascript']],
  ['/model.js', ['model.js', 'text/javascript']],
]);
const port = Number(process.env.PORT ?? 4173);
createServer(async (req, res) => {
  const asset = assets.get(req.url?.split('?')[0]);
  if (!asset) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL(asset[0], import.meta.url));
    res.writeHead(200, { 'Content-Type': asset[1] + '; charset=utf-8' }).end(data);
  } catch {
    res.writeHead(503).end('Asset unavailable');
  }
}).listen(port, 'localhost', () => console.log('http://localhost:' + port));
