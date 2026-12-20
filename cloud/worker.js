// Serwer gry w internecie (Cloudflare). Robi to samo co server.js na komputerze: podłącza graczy do pokoju z src/room.js.
// Ustawienia są w wrangler.jsonc, a wysyła go: npm run wyslij-serwer.
import { DurableObject } from 'cloudflare:workers';
import { createRoom } from '../src/room.js';

const JOIN_TIME = 10; // sekundy: kto w tym czasie nie wejdzie z nickiem, zostaje rozłączony

// Jeden pokój dla wszystkich graczy. Nic nie zapisuje: po wyjściu graczy nicki znikają.
export class GameRoom extends DurableObject {
  room = createRoom();

  fetch() {
    const [client, socket] = Object.values(new WebSocketPair());
    const { room } = this;
    const conn = { send: (text) => socket.send(text), close: () => socket.close(1000) };
    const leave = () => room.leave(conn);
    socket.accept();
    socket.addEventListener('message', ({ data }) => room.message(conn, data));
    socket.addEventListener('close', () => {
      leave();
      socket.close();
    });
    socket.addEventListener('error', leave);
    setTimeout(() => { if (!room.has(conn)) conn.close(); }, JOIN_TIME * 1000);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname !== '/ws') return new Response('Serwer gry Escooter Life działa.');
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Tu wchodzi tylko gra.', { status: 426 });
    if (!env.ORIGINS.split(' ').includes(request.headers.get('Origin'))) return new Response('Z tej strony nie można wejść.', { status: 403 });
    const id = env.ROOM.idFromName('rybnik');
    return env.ROOM.get(id, { locationHint: 'eeur' }).fetch(request); // Europa Wschodnia: najbliżej Polski
  },
};
