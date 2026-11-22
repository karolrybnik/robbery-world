// Gracz: chodzenie, rozglądanie się, skakanie, grawitacja i zderzenia.
// Ten plik nie zależy od grafiki, dzięki temu łatwo go testować.

export const SETTINGS = {
  walkSpeed: 5, // metry na sekundę
  runSpeed: 9, // z wciśniętym Shiftem
  jumpSpeed: 7, // jak mocno się odbijamy
  gravity: 20, // jak szybko spadamy
  radius: 0.35, // "grubość" gracza
  height: 1.7, // wzrost gracza
  eyeHeight: 1.6, // na jakiej wysokości są oczy
  stepHeight: 0.3, // na tak niski stopień wchodzimy sami, bez skakania
  fallLimit: -30, // poniżej tej wysokości wracamy na start
  mouseSensitivity: 0.002,
};

const MAX_PITCH = Math.PI / 2 - 0.01; // nie da się przekręcić głowy do góry nogami

export function createPlayer(spawn) {
  return { x: spawn.x, y: spawn.y, z: spawn.z, vy: 0, onGround: false };
}

// Obrót głowy myszką: yaw = w lewo/prawo, pitch = w górę/dół.
export function applyMouseLook(look, dx, dy) {
  const yaw = look.yaw - dx * SETTINGS.mouseSensitivity;
  const pitch = look.pitch - dy * SETTINGS.mouseSensitivity;
  return { yaw, pitch: Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch)) };
}

// Zamienia wciśnięte klawisze na kierunek ruchu w świecie (długość 1 albo 0).
export function getMoveDirection(keys, yaw) {
  let forward = 0;
  let side = 0;
  if (keys.forward) forward += 1;
  if (keys.back) forward -= 1;
  if (keys.right) side += 1;
  if (keys.left) side -= 1;

  const length = Math.hypot(forward, side);
  if (length === 0) return { x: 0, z: 0 };
  forward /= length; // po skosie nie idziemy szybciej
  side /= length;

  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return {
    x: -sin * forward + cos * side,
    z: -cos * forward - sin * side,
  };
}

function overlapsXZ(p, s, r = SETTINGS.radius) {
  return p.x + r > s.minX && p.x - r < s.maxX && p.z + r > s.minZ && p.z - r < s.maxZ;
}

// Czy gracz "wszedł w" jakąś skrzynkę (stanie na jej wierzchu się nie liczy).
function overlaps(p, s, r) {
  return overlapsXZ(p, s, r) && p.y + SETTINGS.height > s.minY && p.y + 0.05 < s.maxY;
}

// r = "grubość" tego, co sprawdzamy (gracz albo motor).
export function hitsAny(p, solids, r = SETTINGS.radius) {
  return solids.some((s) => overlaps(p, s, r));
}

// Szuka wierzchu skrzynki, na którym gracz wyląduje, spadając z p.y do newY.
function findLanding(p, newY, solids) {
  let best = null;
  for (const s of solids) {
    if (!overlapsXZ(p, s)) continue;
    if (p.y >= s.maxY - 0.001 && newY <= s.maxY && (best === null || s.maxY > best)) {
      best = s.maxY;
    }
  }
  return best;
}

// Szuka spodu skrzynki, w który gracz uderzy głową, skacząc.
function findCeiling(p, newY, solids) {
  const h = SETTINGS.height;
  let best = null;
  for (const s of solids) {
    if (!overlapsXZ(p, s)) continue;
    if (p.y + h <= s.minY + 0.001 && newY + h >= s.minY && (best === null || s.minY < best)) {
      best = s.minY;
    }
  }
  return best;
}

// Wierzch najwyższego niskiego stopnia pod nogami (albo null, gdy to nie stopień, tylko np. ściana).
function stepTop(p, solids) {
  let top = null;
  for (const s of solids) {
    if (!overlapsXZ(p, s) || s.maxY <= p.y || s.maxY > p.y + SETTINGS.stepHeight) continue;
    if (top === null || s.maxY > top) top = s.maxY;
  }
  if (top === null || hitsAny({ ...p, y: top }, solids)) return null;
  return top;
}

// Przesuwa gracza wzdłuż jednej osi ('x' albo 'z'). Na niski stopień wchodzi sam.
function moveAxis(p, axis, delta, solids) {
  const old = p[axis];
  p[axis] += delta;
  if (!hitsAny(p, solids)) return;
  const top = p.onGround ? stepTop(p, solids) : null;
  if (top !== null) p.y = top;
  else p[axis] = old;
}

// Jeden krok gry: przesuwa gracza o czas dt (w sekundach).
export function stepPlayer(player, input, dt, solids, spawn) {
  const p = { ...player };
  const speed = input.keys.run ? SETTINGS.runSpeed : SETTINGS.walkSpeed;
  const dir = getMoveDirection(input.keys, input.yaw);

  // Ruch w bok osobno dla X i Z, żeby dało się "ślizgać" wzdłuż ściany.
  moveAxis(p, 'x', dir.x * speed * dt, solids);
  moveAxis(p, 'z', dir.z * speed * dt, solids);

  if (input.keys.jump && p.onGround) p.vy = SETTINGS.jumpSpeed;

  p.vy -= SETTINGS.gravity * dt;
  const newY = p.y + p.vy * dt;
  p.onGround = false;

  if (p.vy <= 0) {
    const top = findLanding(p, newY, solids);
    if (top !== null) {
      p.y = top;
      p.vy = 0;
      p.onGround = true;
    } else {
      p.y = newY;
    }
  } else {
    const ceiling = findCeiling(p, newY, solids);
    if (ceiling !== null) {
      p.y = ceiling - SETTINGS.height;
      p.vy = 0;
    } else {
      p.y = newY;
    }
  }

  if (p.y < SETTINGS.fallLimit) return createPlayer(spawn); // spadliśmy, wracamy na start
  return p;
}
