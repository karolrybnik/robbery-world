// Pobiera dane całego Rybnika z OpenStreetMap. Serwer jest darmowy i często zajęty, więc pytamy o małe kwadraty, po kolei i z przerwami.
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const AREA = { south: 50.034, west: 18.44, north: 50.188, east: 18.658 };
const [ROWS, COLUMNS] = [4, 5];
const CITY = '[out:json][timeout:60];relation["name"="Rybnik"]["boundary"="administrative"]["admin_level"="6"];out geom;';
const DISTRICTS = '[out:json][timeout:60];area["name"="Rybnik"]["boundary"="administrative"]["admin_level"="6"];relation["boundary"="administrative"]["admin_level"="9"](area);out tags center;';
const WHAT = `(way["building"];relation["building"];way["highway"];way["amenity"];way["natural"];relation["natural"~"water|wood"];
way["landuse"="forest"];relation["landuse"="forest"];way["leisure"];);out geom;`;

const pause = (seconds) => new Promise((done) => { setTimeout(done, seconds * 1000); });

async function ask(query) {
  for (let i = 0; i < 12; i++) {
    try {
      const response = await fetch(SERVERS[i % SERVERS.length], {
        method: 'POST', headers: { 'User-Agent': 'map-data-script' }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(150000),
      });
      if (response.ok) {
        const { elements, remark } = await response.json();
        if (!remark) return elements;
      }
    } catch { /* zajęty albo za wolny: spróbujemy jeszcze raz */ }
    await pause(5 + i * 5);
  }
  throw new Error('OpenStreetMap nie odpowiada. Spróbuj później.');
}

// Zwraca { city, districts, elements }: granica miasta, jego dzielnice i wszystko, co jest na mapie (każda rzecz raz).
export async function downloadMap() {
  const [city] = await ask(CITY);
  const districts = await ask(DISTRICTS);
  const elements = new Map();
  const [high, wide] = [(AREA.north - AREA.south) / ROWS, (AREA.east - AREA.west) / COLUMNS];
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const [south, west] = [AREA.south + row * high, AREA.west + column * wide];
      const found = await ask(`[out:json][timeout:120][bbox:${south},${west},${south + high},${west + wide}];${WHAT}`);
      for (const e of found) elements.set(`${e.type}${e.id}`, e);
      console.log(`Kwadrat ${row * COLUMNS + column + 1} z ${ROWS * COLUMNS}: ${found.length} rzeczy`);
      await pause(2);
    }
  }
  return { city, districts, elements: [...elements.values()] };
}
