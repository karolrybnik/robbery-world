// Prawdziwe zdjęcia powierzchni z Poly Haven (assets/textures). Same liczby, bez grafiki.
// TILE = co ile metrów obrazek się powtarza (np. jedna płyta chodnika z obrazka ma 3 m).
export const TILE = {
  grass: 6, asphalt: 6, sidewalk: 3, plaster: 3, roof: 4, floor: 2.5, villa_floor: 3, concrete: 3,
};
export const TEXTURE_NAMES = Object.keys(TILE);

// Ile razy obrazek się powtórzy na powierzchni w x h metrów (co najmniej raz).
export function tileRepeat(name, w, h) {
  const tile = TILE[name];
  return [Math.max(1, w / tile), Math.max(1, h / tile)];
}
