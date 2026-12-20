// Studio w bloku Orzepowicka 18: gdzie są drzwi, jak przebiega animacja wejścia i co można wybrać. Same liczby, bez grafiki.

// Drzwi w ścianie od ulicy, w przerwie między hulajnogami. out = kierunek od ściany na zewnątrz.
export const DOOR = { x: -172.7, z: -122.13, out: [-0.9758, -0.2186], width: 2, height: 2.4 };
const REACH = 0.95; // tak blisko ściany trzeba podejść, żeby wejść (metry)
const EXIT = 1.5; // tak daleko od ściany stoimy po wyjściu

export const facingDoor = Math.atan2(DOOR.out[0], DOOR.out[1]); // yaw gracza, który patrzy na drzwi
export const outside = (distance, door = DOOR) => ({ x: door.x + door.out[0] * distance, z: door.z + door.out[1] * distance });
export const exitFrom = (door) => ({ ...outside(EXIT, door), yaw: Math.atan2(door.out[0], door.out[1]) + Math.PI });
export const exitSpot = exitFrom(DOOR);

// door = drzwi studia albo klatki 18A (hall18.js).
export function atDoor({ x, z }, door = DOOR) {
  const [dx, dz] = [x - door.x, z - door.z];
  const away = dx * door.out[0] + dz * door.out[1];
  const aside = Math.abs(dx * door.out[1] - dz * door.out[0]);
  return away > -0.2 && away < REACH && aside < door.width / 2;
}

// Animacja wejścia w sekundach: drzwi się rozsuwają, robi się ciemno, świeci napis STUDIO i widać środek.
export const INTRO = { walk: 1, dark: [0.7, 1.1], title: [1, 1.5], titleOff: [2.6, 3], light: [2.7, 3.3] };
const ramp = (t, [from, to]) => Math.max(0, Math.min(1, (t - from) / (to - from)));

// walk = jak daleko weszliśmy (0-1), black = ciemność, title = jak mocno widać napis, inside = rysujemy już studio.
export function introAt(t) {
  const k = ramp(t, [0, INTRO.walk]);
  return {
    walk: k * k * (3 - 2 * k),
    black: ramp(t, INTRO.dark) - ramp(t, INTRO.light),
    title: ramp(t, INTRO.title) - ramp(t, INTRO.titleOff),
    inside: t >= INTRO.dark[1],
    done: t >= INTRO.light[1],
  };
}

// Kolory. id = nazwa koloru w look (scooterTypes.js). part = co to jest na hulajnodze, ecross = co to jest na e-crossie.
// Bez part to miejsce jest tylko na e-crossie (hulajnoga ma trzy kolory, e-cross sześć).
export const PAINTS = [
  { id: 'body', label: 'Kolor 1', part: 'rama i podest', ecross: 'rama i wahacz' },
  { id: 'accent', label: 'Kolor 2', part: 'dodatki', ecross: 'boki, tablica i sprężyna' },
  { id: 'stem', label: 'Kolor 3', part: 'kolumna kierownicy', ecross: 'widelec' },
  { id: 'seat', label: 'Kolor 4', ecross: 'siedzenie' },
  { id: 'fender', label: 'Kolor 5', ecross: 'błotniki' },
  { id: 'rims', label: 'Kolor 6', ecross: 'felgi i szprychy' },
];
export const PALETTE = [
  0x1c1c1f, 0x6b7280, 0xf1f5f9, 0xdc2626, 0xf07a1a, 0xfacc15,
  0x84cc16, 0x15803d, 0x22d3ee, 0x2563eb, 0x7c3aed, 0xec4899,
];
export const LED_COLORS = PALETTE.slice(2); // LED nie świeci na czarno ani na szaro

// Te same naklejki dla każdej hulajnogi. icon = znaczek albo krótki napis, back = kolor tła.
export const STICKERS = [
  { id: 'fire', name: 'Ogień', icon: '🔥', back: '#1f2937' }, { id: 'skull', name: 'Czaszka', icon: '💀', back: '#7f1d1d' },
  { id: 'bolt', name: 'Błyskawica', icon: '⚡', back: '#1e3a8a' }, { id: 'crown', name: 'Korona', icon: '👑', back: '#6d28d9' },
  { id: 'wolf', name: 'Wilk', icon: '🐺', back: '#0e7490' }, { id: 'alien', name: 'Kosmita', icon: '👽', back: '#111827' },
  { id: 'rocket', name: 'Rakieta', icon: '🚀', back: '#0369a1' }, { id: 'heart', name: 'Serce', icon: '❤️', back: '#fbcfe8' },
  { id: 'turbo', name: 'TURBO', icon: 'TURBO', back: '#dc2626' }, { id: 'rybnik', name: 'RYBNIK', icon: 'RYBNIK', back: '#15803d' },
];

// Zakładki po prawej stronie studia. id miejsca = nazwa w ustawieniach hulajnogi (factorySetup).
export const TABS = [
  { label: 'Kolory', kind: 'paint', places: PAINTS },
  { label: 'Naklejki', kind: 'sticker', places: [
    { id: 'stickStem', label: 'Miejsce 1', part: 'kolumna', ecross: 'tablica z przodu' },
    { id: 'stickSide', label: 'Miejsce 2', part: 'boki podestu', ecross: 'boki' },
    { id: 'stickTop', label: 'Miejsce 3', part: 'podest z góry', ecross: 'tylny błotnik' },
  ] },
  { label: 'LED', kind: 'led', places: [
    { id: 'ledDeck', label: 'LED 1', part: 'pod podestem', ecross: 'pod ramą' },
    { id: 'ledStem', label: 'LED 2', part: 'kolumna', ecross: 'widelec' },
    { id: 'ledWheels', label: 'LED 3', part: 'koła', ecross: 'koła' },
    { id: 'ledBars', label: 'LED 4', part: 'kierownica', ecross: 'kierownica' },
  ] },
  { label: 'VESC', kind: 'vesc', places: [] },
];

// Nazwa miejsca na tym pojeździe (undefined = on tego miejsca nie ma).
export const partOf = (place, { ecross }) => (ecross ? place.ecross : place.part);

// Hulajnoga prosto z fabryki: jej kolory, bez naklejek i bez VESC. Niektóre modele mają już LED-y pod podestem (light).
export const factorySetup = ({ body, accent, stem, seat, fender, rims, light = null }) => ({
  body, accent, stem,
  ...(seat === undefined ? {} : { seat, fender, rims }), // te kolory ma tylko e-cross
  stickStem: null, stickSide: null, stickTop: null,
  ledDeck: light, ledStem: null, ledWheels: null, ledBars: null,
  vesc: false,
});

// Przeróbki od innego gracza: zostaje tylko to, co da się wybrać w studiu, a reszta jest jak z fabryki.
export function cleanSetup(look, raw) {
  const color = (value) => Number.isInteger(value) && value >= 0 && value <= 0xffffff;
  const good = (id, value) => {
    if (id === 'vesc') return typeof value === 'boolean';
    if (id.startsWith('stick')) return value === null || STICKERS.some((sticker) => sticker.id === value);
    return color(value) || (id.startsWith('led') && value === null);
  };
  return Object.fromEntries(Object.entries(factorySetup(look)).map(([id, stock]) => [id, good(id, raw?.[id]) ? raw[id] : stock]));
}
export const toCss = (color) => `#${color.toString(16).padStart(6, '0')}`;
export const fromCss = (text) => parseInt(text.slice(1), 16);

// Na jasnej kolumnie napis z marką ma być czarny, na ciemnej biały.
export function labelColor(paint) {
  const [r, g, b] = [paint >> 16, (paint >> 8) & 255, paint & 255];
  return r * 0.299 + g * 0.587 + b * 0.114 > 110 ? 0x111111 : 0xffffff;
}
