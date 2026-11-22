// Gwiazdki poszukiwania: za co policja Cię goni i jak ją zgubić. Bez grafiki.

export const WANTED = {
  max: 4, // najwięcej gwiazdek (4 = SWAT)
  crimeMax: 3, // tyle najwyżej za zwykłe przestępstwa; 4. gwiazdkę daje tylko wielki alarm (kratka w kasynie)
  swatSquad: 4, // tylu antyterrorystów przybiega przy 4 gwiazdkach
  escapeDistance: 30, // tak daleko od policji trzeba być...
  escapeTime: 10, // ...przez tyle sekund, żeby ją zgubić
  policePerStar: 2, // ilu policjantów na każdą gwiazdkę
};

export function createWanted() {
  return { level: 0, escapeTimer: WANTED.escapeTime };
}

// Ile gwiazdek po przestępstwie. kind = kogo uderzyliśmy, knockedOut = czy to był nokaut.
// kind = 'gunshot' to strzał z pistoletu (nawet w powietrze).
export function crimeStars(level, kind, knockedOut) {
  let next = level;
  if (kind === 'gunshot') next = Math.max(level, 1);
  if (kind === 'calm') next = knockedOut ? level + 1 : Math.max(level, 1);
  if (kind === 'police' || kind === 'guard' || kind === 'swat') next = knockedOut ? level + 1 : Math.max(level, 2); // ochroniarz jak policjant
  // agresywnych można bić bez kary (samoobrona)
  return Math.max(level, Math.min(WANTED.crimeMax, next)); // 4 gwiazdek od tego nie ubywa
}

export function addCrime(wanted, kind, knockedOut) {
  const level = crimeStars(wanted.level, kind, knockedOut);
  if (level === wanted.level) return wanted;
  return { level, escapeTimer: WANTED.escapeTime };
}

// Alarm (np. napad na bank): od razu co najmniej tyle gwiazdek.
export function raiseAlarm(wanted, stars) {
  const level = Math.min(WANTED.max, Math.max(wanted.level, stars));
  if (level === wanted.level) return wanted;
  return { level, escapeTimer: WANTED.escapeTime };
}

// nearestPolice = odległość do najbliższego policjanta (Infinity, gdy nie ma żadnego).
export function updateWanted(wanted, nearestPolice, dt) {
  if (wanted.level === 0) return wanted;
  if (nearestPolice <= WANTED.escapeDistance) return { ...wanted, escapeTimer: WANTED.escapeTime };
  const escapeTimer = wanted.escapeTimer - dt;
  if (escapeTimer <= 0) return createWanted(); // policja zgubiona
  return { ...wanted, escapeTimer };
}

// Policjanci na piechotę (przy 4 gwiazdkach tylu co przy 3, za to dochodzi SWAT).
export function policeCount(level) {
  return Math.min(level, WANTED.crimeMax) * WANTED.policePerStar;
}

// Antyterroryści: tylko przy 4 gwiazdkach.
export function swatCount(level) {
  return level > WANTED.crimeMax ? WANTED.swatSquad : 0;
}

// Przy 4 gwiazdkach przyjeżdżają czarne furgonetki SWAT zamiast radiowozów.
export function isSwatLevel(level) {
  return level > WANTED.crimeMax;
}

// Komunikat na ekranie po zmianie gwiazdek z before na after (albo '', gdy nie ma czego mówić).
export function wantedNews(before, after) {
  if (policeCarCount(after.level) > policeCarCount(before.level)) return 'Jedzie radiowóz!';
  if (after.level > before.level && before.level === 0) return 'Policja Cię szuka!';
  if (after.level === 0 && before.level > 0) return 'Zgubiłeś policję!';
  return '';
}

// Radiowozy: od 2 gwiazdek jeden, przy 3 gwiazdkach dwa, przy 4 trzy.
export function policeCarCount(level) {
  return Math.max(0, level - 1);
}
