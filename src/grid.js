// Szuflady na rzeczy z mapy: świat podzielony na kwadraty, żeby nie sprawdzać całego miasta, gdy pytamy o jedno miejsce.

// Prostokąt dookoła kształtu [x1, z1, x2, z2, ...].
export function boxOf(flat) {
  const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (let i = 0; i < flat.length; i += 2) {
    box.minX = Math.min(box.minX, flat[i]);
    box.maxX = Math.max(box.maxX, flat[i]);
    box.minZ = Math.min(box.minZ, flat[i + 1]);
    box.maxZ = Math.max(box.maxZ, flat[i + 1]);
  }
  return box;
}

// items = rzeczy, box(item) = jej prostokąt, size = bok kwadratu w metrach.
export function createGrid(items, box, size) {
  const cells = new Map();
  const boxes = items.map(box);
  const cell = (v) => Math.floor(v / size);
  boxes.forEach((b, i) => {
    for (let cx = cell(b.minX); cx <= cell(b.maxX); cx++) {
      for (let cz = cell(b.minZ); cz <= cell(b.maxZ); cz++) {
        const key = `${cx},${cz}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
    }
  });

  // Wszystko, co wchodzi w prostokąt, w takiej kolejności jak w items, każda rzecz raz.
  function inBox({ minX, maxX, minZ, maxZ }) {
    const found = new Set();
    for (let cx = cell(minX); cx <= cell(maxX); cx++) {
      for (let cz = cell(minZ); cz <= cell(maxZ); cz++) {
        for (const i of cells.get(`${cx},${cz}`) ?? []) {
          const b = boxes[i];
          if (b.minX <= maxX && b.maxX >= minX && b.minZ <= maxZ && b.maxZ >= minZ) found.add(i);
        }
      }
    }
    return [...found].sort((a, b) => a - b).map((i) => items[i]);
  }
  return { inBox, near: (x, z, far = 0) => inBox({ minX: x - far, maxX: x + far, minZ: z - far, maxZ: z + far }) };
}
