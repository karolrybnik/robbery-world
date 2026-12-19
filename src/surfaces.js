// Prawdziwe zdjęcia powierzchni z Poly Haven (assets/textures). Same liczby, bez grafiki.
// TILE = co ile metrów obrazek się powtarza (np. jedna płyta chodnika z obrazka ma 3 m).
export const TILE = {
  grass: 6, asphalt: 6, sidewalk: 3, plaster: 3, roof: 4, floor: 2.5, villa_floor: 3, concrete: 3,
  // Escooter Life (obrazki z Higgsfield). Na ścianach zielony tynk gra zamienia na kolor budynku.
  trawnik: 5, asfalt: 5, kostka: 2.4, dachowka: 3, mur: 6, niebo: 1, drzewo: 1,
  blok_balkon: 6, blok_okna: 6, dom: 7, sklep: 8, garaz: 3,
  rynek: 1, // prawdziwe kamienice ze zdjęcia, nakładane raz (bez powtarzania)
};
export const TEXTURE_NAMES = Object.keys(TILE);

// Nazwa pliku. Drzewo ma przezroczyste tło, a tego JPG nie umie.
export const textureFile = (name) => `${name}.${name === 'drzewo' ? 'webp' : 'jpg'}`;

// Ile razy obrazek się powtórzy na powierzchni w x h metrów (co najmniej raz).
export function tileRepeat(name, w, h) {
  const tile = TILE[name];
  return [Math.max(1, w / tile), Math.max(1, h / tile)];
}
