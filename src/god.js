// Boskie opcje (tryb Boga z tajnej ciężarówki): lista 450 rzeczy, które może robić tylko Bóg. Same dane, bez grafiki.
// pick = ustawia coś w świecie (field = value, drugie kliknięcie wyłącza), act = robi coś raz (godFlow.js).
import { aboveGround, groundDistance } from './pumptrack.js';

const COLORS = [
  ['czerwony', '#ef2b2b'], ['pomarańczowy', '#ff8a1f'], ['żółty', '#ffd91f'], ['limonkowy', '#a8ec1c'], ['zielony', '#1fae3d'],
  ['miętowy', '#7ff0c0'], ['turkusowy', '#17c9c3'], ['błękitny', '#66c8ff'], ['niebieski', '#1f5cff'], ['granatowy', '#16256e'],
  ['fioletowy', '#7a2fe0'], ['liliowy', '#c9a2ff'], ['różowy', '#ff7ac0'], ['malinowy', '#d3125f'], ['bordowy', '#6f1022'],
  ['brązowy', '#7a4a24'], ['złoty', '#e0ac2b'], ['biały', '#ffffff'], ['szary', '#85898f'], ['czarny', '#15161a'],
];
const THINGS = [
  ['🍕', 'pizza'], ['🍔', 'hamburger'], ['🍟', 'frytki'], ['🌭', 'hot dog'], ['🍩', 'pączek'], ['🍪', 'ciastko'], ['🍦', 'lody'], ['🎂', 'tort'], ['🍫', 'czekolada'], ['🍬', 'cukierek'],
  ['🍭', 'lizak'], ['🍉', 'arbuz'], ['🍌', 'banan'], ['🍓', 'truskawka'], ['🍍', 'ananas'], ['🥕', 'marchewka'], ['🥦', 'brokuł'], ['🧀', 'ser'], ['🥚', 'jajko'], ['🍿', 'popcorn'],
  ['⚽', 'piłka nożna'], ['🏀', 'piłka do kosza'], ['🎁', 'prezent'], ['🎈', 'balon'], ['💰', 'worek pieniędzy'], ['💎', 'diament'], ['💵', 'banknot'], ['⭐', 'gwiazda'], ['❤️', 'serce'], ['🔥', 'ogień'],
  ['🌸', 'kwiat'], ['🍄', 'grzyb'], ['🌵', 'kaktus'], ['🎃', 'dynia'], ['💀', 'czaszka'], ['💩', 'kupa'], ['👻', 'duch'], ['👽', 'kosmita'], ['🤖', 'robot'], ['🦆', 'kaczka'],
  ['🐟', 'ryba'], ['🐸', 'żaba'], ['🦖', 'dinozaur'], ['🦄', 'jednorożec'], ['🛴', 'hulajnoga'], ['🎮', 'pad do gier'], ['📱', 'telefon'], ['👑', 'korona'], ['🧦', 'skarpetka'], ['🗿', 'kamienna głowa'],
];
const ANIMALS = [
  ['🐔', 'kurczak'], ['🐷', 'świnia'], ['🐮', 'krowa'], ['🐵', 'małpa'], ['🐶', 'pies'], ['🐱', 'kot'], ['🐭', 'mysz'], ['🐰', 'królik'], ['🦊', 'lis'], ['🐻', 'niedźwiedź'],
  ['🐼', 'panda'], ['🐨', 'koala'], ['🐯', 'tygrys'], ['🦁', 'lew'], ['🐸', 'żaba'], ['🐧', 'pingwin'], ['🦆', 'kaczka'], ['🦉', 'sowa'], ['🐺', 'wilk'], ['🐴', 'koń'],
  ['🦄', 'jednorożec'], ['🐝', 'pszczoła'], ['🐌', 'ślimak'], ['🐢', 'żółw'], ['🐙', 'ośmiornica'], ['🦖', 'dinozaur'], ['🐘', 'słoń'], ['🦒', 'żyrafa'], ['🦘', 'kangur'], ['🦔', 'jeż'],
  ['⛄', 'bałwan'], ['👻', 'duch'], ['🤖', 'robot'], ['👽', 'kosmita'], ['🧟', 'zombie'], ['🤡', 'klaun'],
];
const RIDES = [
  ['🚜', 'traktor'], ['🚒', 'wóz strażacki'], ['🚑', 'karetka'], ['🚌', 'autobus'], ['🏎️', 'bolid'], ['🚲', 'rower'], ['🛴', 'hulajnoga'], ['🛵', 'skuter'], ['🚂', 'parowóz'], ['🚁', 'helikopter'],
  ['✈️', 'samolot'], ['🚀', 'rakieta'], ['🛸', 'UFO'], ['⛵', 'żaglówka'], ['🛒', 'wózek sklepowy'], ['🛹', 'deskorolka'], ['🐎', 'koń wyścigowy'], ['🐄', 'krowa'], ['🐊', 'krokodyl'], ['🦈', 'rekin'],
  ['🥔', 'ziemniak'], ['🧽', 'gąbka'], ['🛁', 'wanna'], ['🚽', 'sedes'],
];
const LIQUIDS = [
  ['lawa', '#ff4a10'], ['mleko', '#ffffff'], ['czekolada', '#5a2d14'], ['sok pomarańczowy', '#ff9d1e'], ['kisiel', '#d81b4a'], ['szlam', '#63d321'], ['złoto', '#f0b82a'], ['ropa', '#101014'], ['oranżada', '#ff5fa8'], ['ocean', '#0b5f9e'],
];
const SHAPES = ['kołyszą się', 'falują', 'skręcają się', 'stoją krzywo', 'rozciągają się', 'pulsują', 'drżą', 'kłaniają się Tobie']; // numer + 1 = kształt w cityShader.js
const FILTERS = [
  ['komiks', 'saturate(2.6) contrast(1.35)'], ['sen', 'blur(1.5px) brightness(1.15) saturate(1.4)'], ['negatyw', 'invert(1)'], ['rentgen', 'invert(1) grayscale(1)'], ['lodowy', 'sepia(0.6) hue-rotate(160deg) saturate(1.8)'],
  ['upalny', 'sepia(0.5) saturate(2) hue-rotate(-15deg)'], ['zielona planeta', 'hue-rotate(70deg)'], ['fioletowa planeta', 'hue-rotate(200deg)'], ['wyblakły', 'saturate(0.35) brightness(1.1)'], ['mroczny', 'brightness(0.55) contrast(1.3)'], ['bardzo jasny', 'brightness(1.45)'],
];
// Prawdziwe miejsca: napisy na budynkach i nazwy ulic z mapy.
export const PLACES = [
  'DWORZEC PKP', 'FOCUS PARK', 'RYBNIK PLAZA', 'ZAMEK', 'TEATR', 'URZĄD MIASTA', 'STRAŻ POŻARNA', 'AUCHAN', 'POLITECHNIKA', 'PAROWOZOWNIA',
  'Rudzka', 'Aleja ROW', 'Budowlanych', 'Żorska', 'Gliwicka', 'Wodzisławska', 'Raciborska', 'Mikołowska', 'Boguszowicka', 'Rondo Lievin',
];
const FIREWORKS = COLORS.filter(([name]) => !['granatowy', 'bordowy', 'brązowy', 'szary', 'czarny', 'miętowy', 'liliowy', 'malinowy'].includes(name));

const group = (name, options) => ({ name, options });
const picks = (name, field, label, list) => group(name, list.map(([text, value, icon = '']) => ({ name: `${icon}${icon && ' '}${label} ${text}`, field, value })));
const acts = (name, act, label, list) => group(name, list.map(([text, value, icon = '']) => ({ name: `${icon}${icon && ' '}${label} ${text}`, act, value })));
const flip = (list) => list.map(([icon, name]) => [name, icon, icon]);
const times = (list) => list.map((v) => [`×${String(v).replace('.', ',')}`, v]);

export const GOD_GROUPS = [
  group('⭐ Najważniejsze', [
    { name: '🔧 NAPRAWA ŚWIATA: wszystko jak dawniej', act: 'repair' },
    { name: '👣 Zejdź na ziemię', act: 'down' },
    { name: '📍 Zejdź na ziemię tam, gdzie patrzysz', act: 'downThere' },
  ]),
  picks('🌌 Kolor nieba', 'sky', 'Niebo:', COLORS),
  picks('🌱 Kolor trawy', 'grass', 'Trawa:', COLORS),
  picks('🛣️ Kolor ulic', 'roads', 'Ulice:', COLORS),
  picks('🏠 Kolor domów', 'houses', 'Domy:', COLORS),
  picks('🌳 Kolor drzew', 'leaves', 'Drzewa:', COLORS),
  picks('🏙️ Wysokość domów', 'tall', 'Domy wysokie', times([0.1, 0.25, 0.5, 0.75, 1.5, 2, 3, 4, 5, 7, 10, 15])),
  picks('🌀 Dziwne domy', 'shape', 'Domy', SHAPES.map((text, i) => [text, i + 1])),
  picks('🌲 Wysokość drzew', 'trees', 'Drzewa wysokie', times([0.2, 0.5, 1.5, 2, 3, 5, 8, 12])),
  picks('🌧️ Deszcz rzeczy', 'rain', 'Deszcz:', flip(THINGS)),
  acts('🗿 Olbrzymy na ziemi', 'statue', 'Olbrzym:', flip(THINGS)),
  picks('🐔 Zamień ludzi', 'people', 'Każdy człowiek to', flip(ANIMALS)),
  picks('🚜 Zamień auta', 'cars', 'Każde auto to', flip(RIDES)),
  picks('🔎 Rozmiar ludzi', 'peopleSize', 'Ludzie', times([0.2, 0.5, 0.75, 1.5, 2, 3, 5, 8, 12, 20])),
  picks('🚗 Rozmiar aut', 'carSize', 'Auta', times([0.2, 0.5, 0.75, 1.5, 2, 3, 4, 5, 7, 10])),
  picks('⏱️ Tempo świata', 'tempo', 'Czas płynie', times([0.1, 0.2, 0.3, 0.5, 0.7, 1.3, 1.6, 2, 2.5, 3])),
  picks('🌊 Wielka woda', 'water', 'Woda do', [0.3, 1, 2, 4, 8, 15, 25, 40].map((m) => [`${String(m).replace('.', ',')} m`, m])),
  picks('🌋 Zamiast wody', 'liquid', 'W powodzi płynie', LIQUIDS),
  acts('⚡ Pioruny', 'bolt', 'Pioruny:', [1, 3, 10, 25, 50, 100].map((n) => [`${n}`, n])),
  acts('☄️ Meteoryty', 'meteor', 'Meteoryty:', [1, 3, 10, 25, 50, 100].map((n) => [`${n}`, n])),
  acts('💥 Wybuchy', 'boom', 'Wybuchy:', [1, 3, 10, 25, 50, 100].map((n) => [`${n}`, n])),
  acts('☢️ Boskie bomby', 'nuke', 'Bomba:', [[1, 1], [5, 1], [25, 1], [100, 1], [1000, 1], [100000, 1], [9999999, 1], [5, 10], [5, 20], [50, 10]]
    .map(([power, count]) => [`moc ${power}, sztuk ${count}`, { power, count }])),
  acts('🎆 Fajerwerki', 'firework', 'Fajerwerki: kolor', FIREWORKS),
  acts('🙃 Wyrzuć ludzi', 'throwPeople', 'Ludzie w górę na', [5, 10, 15, 20, 25, 30, 35, 40].map((m) => [`${m} m`, m])),
  acts('🛫 Wyrzuć auta', 'throwCars', 'Auta w górę na', [5, 10, 15, 20, 25, 30, 35, 40].map((m) => [`${m} m`, m])),
  acts('🗺️ Leć nad miejsce', 'go', 'Nad:', PLACES.map((name) => [name, name])),
  picks('☁️ Wysokość chmury', 'height', 'Chmura na', [30, 50, 70, 120, 150, 200, 250, 300].map((m) => [`${m} m`, m])),
  picks('🕊️ Szybkość lotu', 'speed', 'Lecisz', [10, 20, 60, 90, 140, 200].map((v) => [`${v} m/s`, v])),
  picks('🤍 Kolor chmury', 'cloud', 'Chmura:', COLORS.filter((_, i) => i % 2 === 0)),
  picks('🎬 Boski obraz', 'filter', 'Obraz:', FILTERS),
];
export const GOD_OPTIONS = GOD_GROUPS.flatMap(({ options }) => options);

// Zwykły świat: nic nie jest zmienione.
export const noGod = () => ({
  sky: null, grass: null, roads: null, houses: null, leaves: null, tall: 1, shape: 0, trees: 1, rain: null, people: null, cars: null,
  peopleSize: 1, carSize: 1, tempo: 1, water: 0, liquid: null, height: 90, speed: 40, cloud: '#ffffff', filter: '',
});

export const isPicked = (state, { field, value }) => Boolean(field) && state[field] === value;
// Kliknięcie ustawienia: włącza je, a drugie kliknięcie przywraca zwykłe.
export const pickGod = (state, option) => ({ ...state, [option.field]: isPicked(state, option) ? noGod()[option.field] : option.value });

const plain = (text) => text.toLowerCase();
export const searchGod = (text) => GOD_OPTIONS.filter(({ name }) => plain(text).split(/\s+/).every((word) => plain(name).includes(word)));

// Z jaką prędkością trzeba wyrzucić, żeby doleciało na tyle metrów.
export const throwSpeed = (metres) => Math.sqrt(2 * 9.8 * metres);

// Gdzie na mapie jest budynek z takim napisem albo ulica. null = nie ma.
export function findPlace(map, name) {
  const building = map.buildings.find((b) => b.sign === name);
  const points = building?.p ?? map.roads.find((r) => r.n === name)?.p;
  if (!points) return null;
  const middle = building ? 0 : Math.floor(points.length / 4) * 2;
  return { x: points[middle], z: points[middle + 1] };
}

// W jakie miejsce na ziemi patrzy Bóg (najdalej far metrów od niego). y = ile jest nad ziemią.
export function lookSpot({ x, y, z }, yaw, pitch, far = 320) {
  const flat = Math.cos(pitch);
  const dir = { x: -Math.sin(yaw) * flat, y: Math.sin(pitch), z: -Math.cos(yaw) * flat };
  const away = pitch < -0.02 ? groundDistance(aboveGround({ x, z }, y), dir, far / flat) * flat : far * 0.6;
  return { x: x - Math.sin(yaw) * away, z: z - Math.cos(yaw) * away };
}

const LOWEST = 12; // niżej Bóg nie schodzi (od tego jest „Zejdź na ziemię”)
const HIGHEST = 320;
// Latanie: W A S D, Spacja w górę, Shift w dół. dir = kierunek z getMoveDirection.
export function flyGod(player, dir, keys, speed, dt) {
  const rise = ((keys.jump ? 1 : 0) - (keys.run ? 1 : 0)) * speed * 0.6 * dt;
  return { ...player, x: player.x + dir.x * speed * dt, z: player.z + dir.z * speed * dt, y: Math.max(LOWEST, Math.min(HIGHEST, player.y + rise)), vy: 0, onGround: false };
}
