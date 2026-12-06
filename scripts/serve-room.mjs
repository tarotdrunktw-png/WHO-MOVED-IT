// Serve the production bundle and ephemeral signaling from one origin.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInviteMiddleware } from './short-invite.mjs';
const root = await realpath(fileURLToPath(new URL('../dist/', import.meta.url))).catch(() => { throw Error('Run npm.cmd run build before starting this server.'); });
const signal = createInviteMiddleware();
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff2':'font/woff2'};
async function serve(req, res) {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!path.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const file = await realpath(path);
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'Content-Type': types[extname(file)] || 'application/octet-stream', 'X-Content-Type-Options':'nosniff', 'Cache-Control': 'no-cache'});
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = createReadStream(file); stream.on('error', () => res.destroy()); stream.pipe(res);
  } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
}
const host = process.env.WMI_HOST || '127.0.0.1';
const port = Number(process.env.WMI_PORT || 8787);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid WMI_PORT');
const server = createServer({requestTimeout: 30_000, headersTimeout: 15_000}, (req,res) => signal(req,res,()=>{void serve(req,res);}));
server.listen(port, host, () => console.log(`WHO-MOVED-IT: http://${host}:${port} (same-origin short invitations; no game simulation on server)`));
