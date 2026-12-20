// Szafa ridera (Moja postać w studiu): co można wybrać, strój na start, losowanie i zapis. Same dane, bez grafiki.
// Nowa rzecz do wyboru = nowy wpis w WARDROBE i w DEFAULT_OUTFIT, a rysują ją riderHead.js, riderBody.js i riderExtras.js.
import { PATTERNS } from './patterns.js';
import { PALETTE, STICKERS } from './studio.js';

const SKINS = [0xffe0c7, 0xf1c9a5, 0xd9a066, 0xa86b3c, 0x7a4a26, 0x4a2c1a, 0x8bd450, 0x7dd3fc];
const HAIRS = [0x15110e, 0x4a2f1d, 0x8a5a33, 0xd8b26a, 0xc2410c, 0xe5e7eb, 0xec4899, 0x22d3ee, 0x84cc16, 0x7c3aed];
const EYES = [0x3b2414, 0x2563eb, 0x15803d, 0x6b7280, 0xdc2626, 0xfacc15];
export const TEXT_MAX = 14; // najdłuższy napis

const words = (id, label, options, when) => ({ id, label, kind: 'words', options: Object.entries(options).map(([key, name]) => ({ id: key, name })), when });
const color = (id, label, when, colors = PALETTE) => ({ id, label, kind: 'color', colors, when });
const extra = (id, label) => ({ id, label, kind: 'color', colors: PALETTE, none: true }); // można nie mieć wcale
const pattern = (id, label, when) => ({ id, label, kind: 'pattern', options: PATTERNS, when });
const text = (id, label) => ({ id, label, kind: 'text' });

export const closedHelmet = (o) => ['cross', 'full'].includes(o.head); // zasłania całą twarz
const face = (o) => !closedHelmet(o);
const hat = (o) => o.head !== 'bare';

// view = co pokazuje kamera: y = wysokość, far = odległość, turn = którą stroną stoi (0 = plecy, PI = twarz, bez turn kręci się w kółko).
const HEAD = { y: 1.66, far: 1.25, turn: Math.PI };
const WHOLE = { y: 0.95, far: 3 };
export const WARDROBE = [
  { label: 'Kask', view: HEAD, rows: [
    words('head', 'Na głowie', { cross: 'Kask cross', full: 'Kask z szybą', jet: 'Kask otwarty', bmx: 'Orzeszek', cap: 'Czapka', capback: 'Czapka tyłem', beanie: 'Zimowa', crown: 'Korona', bare: 'Nic' }),
    color('helmet', 'Kolor 1', hat), color('helmet2', 'Kolor 2', hat), pattern('helmetPattern', 'Wzór', (o) => hat(o) && o.head !== 'crown'),
    color('lens', 'Szybka', closedHelmet),
    words('crest', 'Na czubku', { none: 'Nic', spikes: 'Irokez', ears: 'Kocie uszy', horns: 'Rogi' }),
    color('crestColor', 'Kolor czubka', (o) => o.crest !== 'none'),
  ] },
  { label: 'Twarz', view: HEAD, rows: [
    color('skin', 'Skóra', undefined, SKINS), color('eyes', 'Oczy', face, EYES),
    words('hair', 'Włosy', { none: 'Łysy', buzz: 'Jeżyk', short: 'Krótkie', curly: 'Loki', afro: 'Afro', mohawk: 'Irokez', long: 'Długie', tail: 'Kucyk' }, face),
    color('hairColor', 'Kolor włosów', face, HAIRS),
    words('mask', 'Na twarzy', { none: 'Nic', shades: 'Okulary', goggles: 'Gogle', bandana: 'Chusta', beard: 'Broda' }, face),
    color('maskColor', 'Kolor okularów albo chusty', (o) => face(o) && !['none', 'beard'].includes(o.mask)),
  ] },
  { label: 'Góra', view: { y: 1.25, far: 1.9 }, rows: [
    words('top', 'Ubranie', { hoodie: 'Bluza', tshirt: 'Koszulka', longsleeve: 'Długi rękaw', tank: 'Bez rękawów', varsity: 'Bejsbolówka', puffer: 'Puchówka' }),
    color('top1', 'Kolor 1'), color('top2', 'Kolor 2'), pattern('topPattern', 'Wzór'),
    words('gloves', 'Rękawiczki', { yes: 'Zakładam', none: 'Bez' }),
    color('glove', 'Kolor rękawiczek', (o) => o.gloves === 'yes'), color('glove2', 'Ochraniacz dłoni', (o) => o.gloves === 'yes'),
    words('build', 'Sylwetka', { slim: 'Chudy', normal: 'Zwykły', big: 'Duży' }),
  ] },
  { label: 'Napis', view: { y: 1.3, far: 1.6, turn: 0 }, rows: [
    text('text', 'Duży napis na plecach'), color('textColor', 'Kolor napisu'),
    text('text2', 'Mały napis pod spodem'), color('text2Color', 'Kolor małego napisu'),
  ] },
  { label: 'Dół', view: { y: 0.6, far: 2.1 }, rows: [
    words('bottom', 'Spodnie', { joggers: 'Joggery', shorts: 'Krótkie', wide: 'Szerokie', cargo: 'Bojówki', cross: 'Crossowe' }),
    color('pants1', 'Kolor 1'), color('pants2', 'Kolor 2'), pattern('pantsPattern', 'Wzór'),
  ] },
  { label: 'Buty', view: { y: 0.28, far: 1.3 }, rows: [
    words('shoes', 'Buty', { low: 'Sneakersy', high: 'Wysokie', boots: 'Crossowe', slides: 'Klapki' }),
    color('shoe', 'Kolor 1'), color('shoe2', 'Kolor 2'), color('sole', 'Podeszwa'),
  ] },
  { label: 'Dodatki', view: WHOLE, rows: [
    { id: 'badge', label: 'Znaczek z przodu', kind: 'sticker', options: STICKERS, none: true },
    extra('backpack', 'Plecak'), extra('chain', 'Łańcuch'), extra('pads', 'Ochraniacze na łokcie i kolana'), extra('cape', 'Peleryna'), extra('wings', 'Skrzydła'),
  ] },
];
export const ROWS = WARDROBE.flatMap(({ rows }) => rows);

export const DEFAULT_OUTFIT = {
  head: 'cross', helmet: 0xf1f5f9, helmet2: 0xf07a1a, helmetPattern: 'zigzag', lens: 0x2563eb, crest: 'none', crestColor: 0xf07a1a,
  skin: 0xf1c9a5, eyes: 0x3b2414, hair: 'short', hairColor: 0x4a2f1d, mask: 'none', maskColor: 0x1c1c1f,
  top: 'hoodie', top1: 0x1c1c1f, top2: 0xf07a1a, topPattern: 'plain', gloves: 'yes', glove: 0x1c1c1f, glove2: 0xf07a1a, build: 'normal',
  text: 'RYBNIK', textColor: 0xf07a1a, text2: 'ESCOOTER LIFE', text2Color: 0xf1f5f9,
  bottom: 'joggers', pants1: 0x6b7280, pants2: 0x1c1c1f, pantsPattern: 'plain',
  shoes: 'low', shoe: 0xf1f5f9, shoe2: 0xf07a1a, sole: 0xf1f5f9,
  badge: null, backpack: null, chain: null, pads: null, cape: null, wings: null,
};

function allowed({ kind, options, none }, value) {
  if (value === null) return Boolean(none);
  if (kind === 'text') return typeof value === 'string' && value.length <= TEXT_MAX;
  if (kind === 'color') return Number.isInteger(value) && value >= 0 && value <= 0xffffff;
  return options.some(({ id }) => id === value);
}

// Strój z zapisu: gdy czegoś brakuje albo jest zepsute, bierze to ze stroju na start.
export const cleanOutfit = (saved) => Object.fromEntries(ROWS.map((row) => [row.id, allowed(row, saved?.[row.id]) ? saved[row.id] : DEFAULT_OUTFIT[row.id]]));

// Losowy strój. Napisów nie zmienia, a dodatki trafiają się rzadko.
export function randomOutfit(outfit, rng = Math.random) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  return Object.fromEntries(ROWS.map((row) => {
    if (row.kind === 'text') return [row.id, outfit[row.id]];
    if (row.none && rng() < 0.7) return [row.id, null];
    return [row.id, row.kind === 'color' ? pick(row.colors) : pick(row.options).id];
  }));
}

// Zapis w przeglądarce, żeby postać nie znikała po odświeżeniu strony. Bez zapisu (np. tryb prywatny) gra i tak działa.
const KEY = 'escooter-postac';
export function loadOutfit(storage) {
  try {
    return cleanOutfit(JSON.parse(storage().getItem(KEY)));
  } catch {
    return DEFAULT_OUTFIT;
  }
}
export function saveOutfit(storage, outfit) {
  try {
    storage().setItem(KEY, JSON.stringify(outfit));
  } catch (error) {
    console.warn('Nie udało się zapisać postaci.', error);
  }
}

// Co zakrywa ubranie: rękaw (long, short, none) i gołe łydki.
export const sleeveOf = ({ top }) => ({ tshirt: 'short', tank: 'none' }[top] ?? 'long');
export const bareShins = ({ bottom }) => bottom === 'shorts';
