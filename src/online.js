// Połączenie z serwerem gry (przeglądarka): wejście z nickiem, wysyłanie swojego miejsca i lista innych graczy.
import { sampleAt } from './netState.js';

export const SEND_EVERY = 0.1; // sekundy: 10 razy na sekundę
const STILL_HERE = 5; // gdy nic się nie zmienia, co tyle sekund dajemy znać, że dalej gramy
const RETRY = 3; // po zerwaniu łączymy się znowu co tyle sekund
const PATIENCE = 8; // tyle sekund czekamy na odpowiedź serwera

// Serwer w internecie (cloud/worker.js). Pusty adres = na stronie z GitHuba gra się samemu.
const INTERNET_SERVER = 'wss://escooter-life.karolrybnik.workers.dev/ws';

// Na własnym komputerze serwerem gry jest ten sam program, który wysyła stronę (npm start).
export function serverAddress({ protocol, host, hostname }) {
  if (hostname.endsWith('github.io')) return INTERNET_SERVER || null;
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws`;
}

const clock = () => performance.now() / 1000;

// Zwraca obietnicę: online, gdy serwer wpuścił, albo błąd z polem why ('taken', 'nick', 'full', 'offline').
export function joinGame({ address, nick, outfit, Socket = WebSocket, now = clock }) {
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) => v.toString(36)).join('-'); // po nim serwer pozna nas po zerwaniu internetu
  const players = new Map(); // numer gracza → { nick, outfit, setups, samples }
  const online = { nick, players, connected: false, problem: null, publish, setOutfit, setSetup, hit, takeEvents, seen };
  const setups = {}; // nasze hulajnogi przerobione w studiu: model → ustawienia
  const waiting = new Map(); // zmiany wyglądu do wysłania. Przeciąganie po kolorach daje ich dziesiątki na sekundę, a serwerowi wystarczy ostatnia
  const shots = new Map(); // numer gracza → obrażenia do wysłania (karabin strzela szybciej, niż wysyłamy)
  let events = []; // co nam zrobili inni: { type: 'hit', nick, damage }
  let socket = null;
  let latest = null;
  let sent = { text: '', time: 0 };

  const add = ({ n, nick: name, outfit: look, setups: bikes, state }) => players.set(n, { nick: name, outfit: look, setups: bikes ?? {}, samples: state ? [{ time: now(), state }] : [] });

  function publish(state) {
    latest = state;
  }
  function setOutfit(next) {
    outfit = next;
    waiting.set('outfit', { type: 'outfit', outfit });
  }
  function setSetup(model, setup) {
    setups[model] = setup;
    waiting.set(model, { type: 'setup', model, setup });
  }

  const send = (message) => { if (online.connected) socket.send(JSON.stringify(message)); };
  function hit(n, damage) {
    shots.set(n, (shots.get(n) ?? 0) + damage);
  }
  function takeEvents() {
    const taken = events;
    events = [];
    return taken;
  }
  // Gdzie są teraz inni gracze (do celowania).
  function seen() {
    return [...players].filter(([, p]) => p.samples.length).map(([n, { samples }]) => {
      const { x, y, z, riding, scooter } = sampleAt(samples, now());
      return { id: n, x, z, y: riding ? scooter.hop : y };
    });
  }

  function receive(message) {
    if (message.type === 'hit') events = [...events.slice(-20), message];
    const player = players.get(message.n);
    if (message.type === 'in') add(message.player);
    if (message.type === 'out') players.delete(message.n);
    if (message.type === 'state' && player) player.samples.push({ time: now(), state: message.state });
    if (message.type === 'outfit' && player) player.outfit = message.outfit;
    if (message.type === 'setup' && player) player.setups[message.model] = message.setup;
  }

  function open() {
    return new Promise((resolve, reject) => {
      const fail = (why, text) => reject(Object.assign(new Error(text), { why }));
      const ws = new Socket(address);
      const timer = setTimeout(() => ws.close(), PATIENCE * 1000);
      socket = ws;
      ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'join', nick, id, outfit })));
      ws.addEventListener('message', ({ data }) => {
        const message = JSON.parse(data);
        if (message.type === 'refused') {
          fail(message.why, message.text);
          ws.close();
        } else if (message.type === 'welcome') {
          clearTimeout(timer);
          players.clear();
          message.players.forEach(add);
          online.nick = message.nick;
          online.connected = true;
          sent = { text: '', time: 0 };
          for (const [model, setup] of Object.entries(setups)) setSetup(model, setup); // po zerwaniu serwer już ich nie pamięta
          resolve(online);
        } else receive(message);
      });
      ws.addEventListener('close', () => {
        clearTimeout(timer);
        fail('offline', 'Serwer gry nie odpowiada.');
        if (!online.connected || ws !== socket) return;
        online.connected = false;
        players.clear();
        setTimeout(reconnect, RETRY * 1000);
      });
    });
  }

  async function reconnect() {
    try {
      await open();
      online.problem = null;
    } catch (error) {
      online.problem = error.why === 'offline' ? null : error.message;
      if (error.why !== 'nick') setTimeout(reconnect, RETRY * 1000);
    }
  }

  // Osobny zegar, a nie pętla rysowania: w schowanej karcie gra nie rysuje, ale nick ma zostać nasz.
  const sendLatest = () => {
    if (!online.connected) return;
    const [change] = waiting; // najwyżej jedna zmiana wyglądu naraz
    if (change) {
      waiting.delete(change[0]);
      socket.send(JSON.stringify(change[1]));
    }
    const [shot] = shots; // trafienia jednej osoby naraz
    if (shot) {
      shots.delete(shot[0]);
      send({ type: 'hit', n: shot[0], damage: shot[1] });
    }
    const text = JSON.stringify({ type: 'state', state: latest });
    if (text === sent.text && now() - sent.time < STILL_HERE) return;
    sent = { text, time: now() };
    socket.send(text);
  };

  return open().then((ready) => {
    setInterval(sendLatest, SEND_EVERY * 1000);
    return ready;
  });
}
