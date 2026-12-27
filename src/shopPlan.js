// Sklepy na parterach w centrum: podział ściany na lokale, szyldy i kolory. Same liczby i napisy, bez grafiki.
// Nazwy są ogólne: to nie są prawdziwe firmy z Rybnika. Ściany wybiera tools/shopWalls.js.
const WIDE = 5; // tyle metrów ma zwykły lokal

// goods = co leży na wystawie (shopWindows.js), color = szyld i markiza, frame = ramy witryny, ink = litery.
const white = '#f7f3e8';
const gold = '#e9c46a';
const shop = (name, goods, color, frame = 0x2b2f33, ink = white) => ({ name, goods, color, frame, ink });
export const SHOPS = [
  shop('PIEKARNIA', 'bread', 0x7a4a24, 0x4a2f1c, '#ffe2b0'), shop('KWIATY', 'flowers', 0x2f6b45, 0x24402f),
  shop('APTEKA', 'bottles', 0x0f7a4f, 0xdfe3e0), shop('KAWIARNIA', 'cafe', 0x3c2a22, 0x3c2a22, gold),
  shop('MODA DAMSKA', 'clothes', 0x1f1f22, 0x1f1f22), shop('KSIĘGARNIA', 'books', 0x24476b, 0x20303f),
  shop('LODY NATURALNE', 'cafe', 0xd77a92, 0xf0ebe0), shop('OBUWIE', 'shoes', 0x6d1f2b, 0x3a2a24),
  shop('OPTYK', 'glasses', 0x1d5c86, 0xd9dcdd), shop('ZABAWKI', 'toys', 0xd2581c, 0xefe8da),
  shop('PIZZERIA', 'cafe', 0xa52a22, 0x2c3a2c), shop('CUKIERNIA', 'cakes', 0x8c5a72, 0xf1e9dd),
  shop('FRYZJER', 'bottles', 0x202427, 0x202427, gold), shop('WARZYWA I OWOCE', 'fruit', 0x3c7a2c, 0x34462c),
  shop('ZEGARMISTRZ', 'jewels', 0x20293a, 0x2a2420, gold), shop('ROWERY', 'bikes', 0x1b6f7d, 0x2b2f33),
  shop('RESTAURACJA', 'cafe', 0x32403a, 0x2a2420, gold), shop('ODZIEŻ MĘSKA', 'clothes', 0x2a3a52, 0x23282e),
  shop('TELEFONY', 'phones', 0x3a3f8c, 0xcfd3d6), shop('JUBILER', 'jewels', 0x5a1f33, 0x1f1b1a, gold),
  shop('HERBATY ŚWIATA', 'bottles', 0x5b6b2a, 0x3b2c1e), shop('ANTYKI', 'jewels', 0x5c4326, 0x34261a, gold),
  shop('DROGERIA', 'bottles', 0x9a3f7a, 0xe7e4df), shop('BISTRO', 'cafe', 0xc7832a, 0x2b2f33),
  shop('GALERIA OBRAZÓW', 'books', 0x44474b, 0x2a2a2c), shop('HULAJNOGI', 'bikes', 0x2f8f3a, 0x23282e),
  shop('TOREBKI', 'shoes', 0x8a6a4a, 0x2f2620), shop('DELIKATESY', 'fruit', 0x86321f, 0x3a2c22), shop('UPOMINKI', 'toys', 0x246a6a, 0xe9e2d2),
];
export const GOODS = [...new Set(SHOPS.map((s) => s.goods))];

const STEP = 7; // kolejne lokale biorą co siódmy szyld z listy, więc sąsiedzi zawsze się różnią
export const shopAt = (number) => SHOPS[(number * STEP) % SHOPS.length];
export const isCafe = (number) => shopAt(number).goods === 'cafe';
export const shopCount = (length) => Math.max(1, Math.round(length / WIDE));

// Dane z pliku [początek obrysu, numer ściany, numer pierwszego lokalu] ułożone według budynków.
// Sąsiednie domy mają wspólne rogi, więc budynek poznajemy po dwóch pierwszych.
export const shopKey = (b) => b.p.slice(0, 4).join();
export function shopIndex(rows = []) {
  const index = new Map();
  for (const [key, edge, start] of rows) index.set(key, [...(index.get(key) ?? []), [edge, start]]);
  return index;
}

// Na jakiej wysokości stoi budynek. Dom ze sklepami ma próg na poziomie chodnika przed nimi, inny stoi na średniej wysokości rogów.
// shops = [[numer ściany, ...], ...] albo undefined. lift = o ile wyżej jest parter z podestem i schodami (b.lift).
export function groundLevel(ring, shops, heightAt, lift = 0) {
  if (!shops) return lift + ring.reduce((sum, [x, z]) => sum + heightAt(x, z), 0) / ring.length;
  const ends = shops.flatMap(([edge]) => [ring[edge], ring[(edge + 1) % ring.length]]);
  return Math.max(...ends.map(([x, z]) => heightAt(x, z))) - 0.05;
}

// Wolny kawałek parteru dzieli się na lokale. from, to = metry od początku ściany, start = numer pierwszego lokalu.
export function splitShops(from, to, start) {
  const count = shopCount(to - from);
  const wide = (to - from) / count;
  return Array.from({ length: count }, (_, i) => {
    const number = start + i;
    const door = [0.16, 0.84, 0.5][(number * 5) % 3]; // gdzie są drzwi (część szerokości)
    return { number, from: from + i * wide, to: from + (i + 1) * wide, door, awning: number % 5 < 3 || isCafe(number), ...shopAt(number) };
  });
}
