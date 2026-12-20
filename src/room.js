// Pokój gry na serwerze: kto gra, pilnowanie nicków i przekazywanie wiadomości. Nie wie nic o sieci,
// więc działa tak samo na komputerze (server.js) i w internecie (cloud/worker.js). conn = połączenie gracza: { send(tekst), close() }.
import { cleanNick, isRude, nickKey, nickProblem } from './nick.js';
import { cleanState } from './netState.js';
import { cleanOutfit } from './outfit.js';
import { SCOOTERS } from './scooterTypes.js';
import { cleanSetup } from './studio.js';

export const MAX_PLAYERS = 30;
export const SILENCE = 150; // po tylu sekundach ciszy uznajemy, że gracz zniknął, i zwalniamy jego nick
export const FLOOD = 40; // więcej wiadomości na sekundę od jednej osoby = rozłączamy (gra wysyła 10)
export const SHOT = { far: 320, most: 100 }; // strzał dolatuje najwyżej tyle metrów i zabiera najwyżej tyle zdrowia
const LONGEST = 8192; // dłuższych wiadomości nie czytamy

// Strój od gracza: bez zepsutych wartości i bez brzydkich napisów na plecach.
function safeOutfit(raw) {
  const outfit = cleanOutfit(raw);
  for (const row of ['text', 'text2']) if (isRude(outfit[row])) outfit[row] = '';
  return outfit;
}

export function createRoom(now = () => Date.now() / 1000) {
  const players = new Map(); // conn → { n, nick, id, outfit, setups, state, seen }
  const traffic = new WeakMap(); // conn → { since, count }: ile wiadomości w tej sekundzie
  let count = 0;

  const post = (conn, text) => {
    try {
      conn.send(text);
    } catch { /* ten gracz właśnie się rozłączył, zaraz zniknie z listy */ }
  };
  const send = (conn, message) => post(conn, JSON.stringify(message));
  const tellOthers = (conn, message) => {
    const text = JSON.stringify(message);
    for (const other of players.keys()) if (other !== conn) post(other, text);
  };
  const visible = ({ n, nick, outfit, setups, state }) => ({ n, nick, outfit, setups, state }); // bez id: to sekret gracza

  function leave(conn) {
    const player = players.get(conn);
    if (!player) return;
    players.delete(conn); // nick jest od razu wolny
    tellOthers(conn, { type: 'out', n: player.n });
  }

  function kick(conn) {
    leave(conn);
    conn.close();
  }

  function join(conn, { nick, id, outfit }) {
    if (players.has(conn)) return;
    const refuse = (why, text) => send(conn, { type: 'refused', why, text });
    const problem = nickProblem(nick);
    if (problem) return refuse('nick', problem);
    if (typeof id !== 'string' || id.length < 8) return refuse('nick', 'Coś poszło nie tak. Odśwież stronę.');
    for (const [other, player] of [...players]) {
      // Zniknął bez pożegnania albo to ten sam gracz, któremu na chwilę zerwało internet.
      if (now() - player.seen > SILENCE || player.id === id) kick(other);
    }
    if ([...players.values()].some((player) => nickKey(player.nick) === nickKey(nick))) return refuse('taken', 'Ten nick jest zajęty. Wymyśl inny.');
    if (players.size >= MAX_PLAYERS) return refuse('full', 'Gra jest pełna. Spróbuj za chwilę.');
    const player = { n: ++count, nick: cleanNick(nick), id, outfit: safeOutfit(outfit), setups: {}, state: null, seen: now() };
    send(conn, { type: 'welcome', nick: player.nick, players: [...players.values()].map(visible) });
    players.set(conn, player);
    tellOthers(conn, { type: 'in', player: visible(player) });
  }

  // Strzał: dowiaduje się tylko trafiony, i tylko gdy naprawdę jest w pobliżu.
  function shoot(player, { n, damage }) {
    const found = [...players].find(([, other]) => other.n === n);
    if (!found || found[1] === player || !player.state || !found[1].state || !(damage > 0)) return;
    const [conn, { state }] = found;
    if (Math.hypot(state.x - player.state.x, state.z - player.state.z) > SHOT.far) return;
    send(conn, { type: 'hit', nick: player.nick, damage: Math.min(SHOT.most, damage) });
  }

  function flooding(conn) {
    const last = traffic.get(conn);
    if (!last || now() - last.since >= 1) traffic.set(conn, { since: now(), count: 1 });
    else last.count++;
    return traffic.get(conn).count > FLOOD;
  }

  function message(conn, text) {
    if (flooding(conn)) {
      kick(conn);
      return;
    }
    if (typeof text !== 'string' || text.length > LONGEST) return;
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return;
    }
    if (data?.type === 'join') {
      join(conn, data);
      return;
    }
    const player = players.get(conn);
    if (!player) return;
    player.seen = now();
    if (data?.type === 'state') {
      const state = cleanState(data.state);
      if (!state) return;
      player.state = state;
      tellOthers(conn, { type: 'state', n: player.n, state });
    } else if (data?.type === 'outfit') {
      player.outfit = safeOutfit(data.outfit);
      tellOthers(conn, { type: 'outfit', n: player.n, outfit: player.outfit });
    } else if (data?.type === 'hit') {
      shoot(player, data);
    } else if (data?.type === 'setup' && Object.hasOwn(SCOOTERS, data.model)) { // hulajnoga przerobiona w studiu
      const { model } = data;
      const setup = cleanSetup(SCOOTERS[model].look, data.setup);
      player.setups[model] = setup;
      tellOthers(conn, { type: 'setup', n: player.n, model, setup });
    }
  }

  return { message, leave, has: (conn) => players.has(conn), get size() { return players.size; } };
}
