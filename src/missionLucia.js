// Misja 1 "Spotkanie z Lucią": Lucia (dziewczyna bohatera) wychodzi z więzienia. Jedziemy po nią,
// rozmawiamy, ona siada za nami na motorze i razem wracamy do willi. Same liczby i napisy (bez grafiki).
import { PRISON } from './prison.js';
import { lineAt, linesTime } from './prologue.js';
import { dist, headingTo, inGarden, seatSpot, besideBike, canBoard, BOARD_DISTANCE, SEAT_BEHIND } from './lucia.js';

export { inGarden, seatSpot, BOARD_DISTANCE, SEAT_BEHIND };

// Lucia czeka przed bramą więzienia (brama jest od strony autostrady, +Z).
export const LUCIA_SPOT = { x: PRISON.x, z: PRISON.z + PRISON.d / 2 + 3 };
export const TALK_DISTANCE = 5; // tak blisko trzeba podejść (albo podjechać), żeby zacząć rozmowę

// Kto co mówi. who: 'lucia' albo 'ty'. time = ile sekund napis jest na ekranie.
export const LUCIA_LINES = {
  meet: [
    { who: 'lucia', text: 'No nareszcie! Już myślałam, że o mnie zapomniałeś.', time: 3.5 },
    { who: 'ty', text: 'Nigdy w życiu. Jak tam było?', time: 2.5 },
    { who: 'lucia', text: 'Zimno, nudno, a jedzenie jak z kosza. Ale to już koniec.', time: 4 },
    { who: 'ty', text: 'Słyszałaś... o moim bracie?', time: 3 },
    { who: 'lucia', text: 'Słyszałam. Tak mi przykro... Był dla mnie jak rodzina.', time: 4 },
    { who: 'ty', text: 'Ci z kasyna jeszcze za to zapłacą. Ale nie dzisiaj.', time: 3.5 },
    { who: 'lucia', text: 'Dzisiaj zabierz mnie do domu. Masz jeszcze ten motor?', time: 3.5 },
    { who: 'ty', text: 'Jasne. Podjadę, wskakuj.', time: 2.5 },
  ],
  ride: [
    { who: 'lucia', text: 'Trzymam się! Tylko nie szalej.', time: 3 },
    { who: 'tlo', text: '', time: 5 }, // chwila ciszy
    { who: 'lucia', text: 'Tęskniłam za tym miastem... Jedźmy do willi.', time: 3.5 },
  ],
  home: [
    { who: 'lucia', text: 'Dom... Nareszcie.', time: 2.5 },
    { who: 'ty', text: 'Odpocznij. Jutro zaczynamy od nowa.', time: 3 },
    { who: 'lucia', text: 'Razem. Jak dawniej.', time: 2.5 },
  ],
};

// Etapy: off (nie gramy) → toPrison → meet (rozmowa) → board (czeka na motor) → ride → home (rozmowa) → done.
export function createLuciaMission() {
  return { stage: 'off', talk: null, t: 0, lucia: { ...LUCIA_SPOT, y: 0, heading: 0, onBike: false } };
}

export function startLuciaMission() {
  return { ...createLuciaMission(), stage: 'toPrison' };
}

export const isPlaying = (m) => m.stage !== 'off' && m.stage !== 'done';
export const luciaVisible = (m) => m.stage !== 'off';

const talk = (m, stage, lines) => ({ ...m, stage, talk: lines, t: 0 });

// Jedna klatka. world = { player, bike, riding }. Zwraca nową misję (event = co się właśnie stało albo null).
export function stepLuciaMission(m, { player, bike, riding }, dt) {
  if (!isPlaying(m)) return { ...m, event: null };
  let next = { ...m, t: m.t + dt, event: null, lucia: { ...m.lucia } };
  const lucia = next.lucia;

  if (next.stage === 'toPrison' && dist(player, lucia) <= TALK_DISTANCE) next = { ...talk(next, 'meet', 'meet'), event: 'met' };
  else if (next.stage === 'meet' && next.t >= linesTime(LUCIA_LINES.meet)) next = { ...next, stage: 'board', talk: null };
  else if (next.stage === 'board' && canBoard(lucia, bike, riding)) {
    next = { ...talk(next, 'ride', 'ride'), event: 'boarded' };
    next.lucia.onBike = true;
  } else if (next.stage === 'ride' && !riding) {
    next = { ...next, stage: 'board', talk: null, event: 'leftBike' };
    Object.assign(next.lucia, besideBike(bike), { onBike: false });
  } else if (next.stage === 'ride' && inGarden(bike)) {
    next = { ...talk(next, 'home', 'home'), event: 'home' };
    Object.assign(next.lucia, besideBike(bike), { onBike: false });
  } else if (next.stage === 'home' && next.t >= linesTime(LUCIA_LINES.home)) next = { ...next, stage: 'done', talk: null, event: 'done' };

  if (next.lucia.onBike) Object.assign(next.lucia, seatSpot(bike));
  else if (next.stage !== 'toPrison' || dist(player, lucia) < 15) next.lucia.heading = headingTo(next.lucia, player); // patrzy na nas
  return next;
}

// Napis z rozmowy, który teraz widać (albo null).
export function luciaLine(m) {
  if (!m.talk) return null;
  const line = lineAt(LUCIA_LINES[m.talk], m.t);
  return line && line.text ? line : null;
}

// Podpowiedź na dole ekranu (albo '' gdy nic nie trzeba mówić).
export function luciaHint(m, { riding, bike }) {
  if (m.stage === 'toPrison') return 'Misja: jedź pod więzienie (za granicą, przy autostradzie)';
  if (m.stage === 'board' && !riding) return 'Misja: przyprowadź motor do Lucii';
  if (m.stage === 'board') return dist(bike, m.lucia) <= 12 ? 'Misja: podjedź bliżej, Lucia wsiądzie' : 'Misja: wróć motorem po Lucię';
  if (m.stage === 'ride') return 'Misja: zawieź Lucię do willi';
  return '';
}

// Kropka na mapie: gdzie jechać (albo null).
export function luciaMarker(m) {
  if (m.stage === 'toPrison' || m.stage === 'board') return { ...m.lucia, name: 'Lucia' };
  return null;
}
