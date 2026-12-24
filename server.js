// Mały serwer, dzięki któremu gra otwiera się w przeglądarce: http://localhost:8080
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createRoom } from './src/room.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
};

const server = http
  .createServer(async (req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(root)) {
      res.writeHead(403);
      res.end();
      return;
    }
    try {
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Nie znaleziono');
    }
  });

// Multiplayer: wspólny pokój dla wszystkich, którzy otworzyli grę z tego komputera.
const room = createRoom();
new WebSocketServer({ server, path: '/ws', maxPayload: 8192 }).on('connection', (socket) => {
  const conn = { send: (text) => socket.send(text), close: () => socket.close() };
  socket.on('message', (data) => room.message(conn, data.toString()));
  socket.on('close', () => room.leave(conn));
  socket.on('error', (error) => console.warn('Błąd połączenia gracza:', error.message));
});

const host = process.argv.includes('--local') ? '127.0.0.1' : undefined;
server.listen(port, host, () => console.log(`Gra działa: http://${host ?? 'localhost'}:${port}`));
