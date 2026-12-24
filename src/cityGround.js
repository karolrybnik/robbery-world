// Mapa wysokości okolicy gracza dla karty graficznej: dzięki niej cityShader.js wie, gdzie jest ziemia pod domem na wzgórzu i w dolinie.
// Same liczby, bez grafiki.
import { terrainAt } from './terrain.js';

// size x size punktów co step metrów (2 km, dalej niż sięga wzrok). Nowa mapa dopiero, gdy odejdziemy o refresh metrów.
export const GROUND = { size: 512, step: 4, refresh: 200 };

// Róg mapy, której środek jest przy graczu. Punkty zawsze trafiają w te same miejsca terenu, więc nic nie drga po odświeżeniu.
export function groundCorner({ x, z }) {
  const { size, step } = GROUND;
  const corner = (middle) => (Math.round(middle / step) - size / 2) * step;
  return { x: corner(x), z: corner(z) };
}

// Wpisuje wysokości rzędami do heights. encode = jak zapisać liczbę dla karty graficznej.
export function fillGround(heights, corner, encode = (metres) => metres) {
  const { size, step } = GROUND;
  for (let j = 0, i = 0; j < size; j++) {
    for (let k = 0; k < size; k++) heights[i++] = encode(terrainAt(corner.x + k * step, corner.z + j * step));
  }
  return heights;
}
