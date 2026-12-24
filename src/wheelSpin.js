// Kręcenie kół hulajnóg i crossów. Same liczby, bez grafiki.

// O ile obraca się koło, gdy pojazd przejedzie kawałek drogi (metry). Przód to -Z, więc jazda do przodu kręci w minus.
// Wzór na kole powtarza się co 1/5 obrotu: przy większym skoku na klatkę wyglądałoby, że kręci się do tyłu, stąd granica.
export const TURN_LIMIT = 0.55;
export const wheelTurn = (distance, radius) => Math.max(-TURN_LIMIT, Math.min(TURN_LIMIT, -distance / radius));
// Droga do przodu między dwoma miejscami pojazdu. Przeskok na drugi koniec mapy się nie liczy.
export function rolled(from, to) {
  if (!from) return 0;
  const way = -(to.x - from.x) * Math.sin(to.heading) - (to.z - from.z) * Math.cos(to.heading);
  return Math.abs(way) > 5 ? 0 : way;
}
