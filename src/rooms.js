// Obliczenia ścian budynku z drzwiami. Bez grafiki, dzięki temu łatwo to testować.

export const WALL = 0.3; // grubość ściany
export const DOOR = { width: 2.4, height: 2.6 };

// Zwraca klocki {x, y, z, w, h, d} tworzące ściany i dach budynku.
// y = wysokość spodu klocka.
// facing: 1 = drzwi od strony +Z, -1 = drzwi od strony -Z.
// backHole = { lx, w, h }: otwór przy podłodze w tylnej ścianie (np. kratka wentylacyjna kasyna).
export function roomParts({ x, z, w, d, h, facing = 1, backHole = null }) {
  const t = WALL;
  const frontZ = z + facing * (d / 2 - t / 2);
  const backZ = z - facing * (d / 2 - t / 2);
  const side = (w - DOOR.width) / 2; // szerokość ściany po każdej stronie drzwi

  return [
    ...backWall(x, backZ, w, h, t, backHole), // tylna ściana
    { x: x - w / 2 + t / 2, y: 0, z, w: t, h, d }, // lewa
    { x: x + w / 2 - t / 2, y: 0, z, w: t, h, d }, // prawa
    { x: x - w / 2 + side / 2, y: 0, z: frontZ, w: side, h, d: t }, // przód, obok drzwi
    { x: x + w / 2 - side / 2, y: 0, z: frontZ, w: side, h, d: t }, // przód, obok drzwi
    { x, y: DOOR.height, z: frontZ, w: DOOR.width, h: h - DOOR.height, d: t }, // nad drzwiami
    { x, y: h, z, w, h: t, d }, // dach
  ];
}

// Tylna ściana: cała albo w trzech kawałkach dookoła otworu (lewo, prawo, nad otworem).
function backWall(x, z, w, h, t, hole) {
  if (!hole) return [{ x, y: 0, z, w, h, d: t }];
  const left = x - w / 2;
  const right = x + w / 2;
  const holeLeft = x + hole.lx - hole.w / 2;
  const holeRight = x + hole.lx + hole.w / 2;
  return [
    { x: (left + holeLeft) / 2, y: 0, z, w: holeLeft - left, h, d: t },
    { x: (holeRight + right) / 2, y: 0, z, w: right - holeRight, h, d: t },
    { x: x + hole.lx, y: hole.h, z, w: hole.w, h: h - hole.h, d: t },
  ];
}

// Zamienia klocek na granice, których używa fizyka gracza.
export function toSolid({ x, y, z, w, h, d }) {
  return {
    minX: x - w / 2,
    maxX: x + w / 2,
    minY: y,
    maxY: y + h,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  };
}

// Pozycja w środku budynku. lz > 0 = bliżej drzwi, lz < 0 = bliżej tylnej ściany.
export function insideAt(building, lx, lz) {
  return { x: building.x + lx, z: building.z + building.facing * lz };
}
