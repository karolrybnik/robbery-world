// Dokładna hulajnoga: podest, wahacze ze sprężynami, kolumna, błotniki, lampy i linki. Wymiary z look (scooterTypes.js).
// Miejsca pod naklejki, LED-y i napis są te same co w scooterFrame.js.
import { WHEEL_Z } from './scooterTricks.js';
import { BAR_HEIGHT } from './scooterFrame.js';

const STEM_Z = 0.05; // kolumna względem środka przedniego koła
const TOP = 0.238; // tu stoją buty

// Błotnik: łuk nad kołem od kąta from do to (0 = góra, + = do tyłu).
function fender(kit, stuff, y, z, r, wide, from, to) {
  const steps = kit.fine ? 12 : 5;
  const across = [[-0.5, -0.016], [-0.5, 0], [-0.32, 0.007], [0, 0.01], [0.32, 0.007], [0.5, 0], [0.5, -0.016]];
  kit.skin(Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    const end = 1 - 0.35 * Math.max(0, Math.abs((i / steps) * 2 - 1) - 0.8) * 5; // końce są węższe
    return across.map(([x, up]) => [x * wide * end, y + Math.cos(a) * (r + up), z + Math.sin(a) * (r + up)]);
  }), stuff);
}

// Płytka z zaokrąglonymi końcami między punktami [z, y]: wahacz albo łącznik.
function link(kit, [z1, y1], [z2, y2], w1, w2, thick, stuff, x) {
  const way = Math.atan2(y2 - y1, z2 - z1);
  const steps = kit.fine ? 6 : 2;
  const end = (z, y, r, from) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = way + from + (Math.PI * i) / steps;
    return [z + Math.cos(a) * r, y + Math.sin(a) * r];
  });
  kit.plate([...end(z2, y2, w2, -Math.PI / 2), ...end(z1, y1, w1, Math.PI / 2)], thick, stuff, x, 0.003);
}

function lamp(kit, x, y, z) {
  kit.add(tubeZ(kit, 0.034, 0.03, 0.045), 'plastic', x, y, z);
  kit.add(tubeZ(kit, 0.028, 0.028, 0.006), 'lamp', x, y, z - 0.024);
}
const tubeZ = (kit, front, back, long) => kit.cylinder(back, front, long).rotateX(-Math.PI / 2);

function brake(kit, R, tire, z, back) { // zacisk na tarczy z lewej strony
  const x = -(tire / 2 + 0.011);
  kit.block([0.03, 0.045, 0.034], 'dark', x, R + R * 0.42, z + back * R * 0.16);
  if (kit.fine) kit.bolts(2, 0.012, x - 0.016, 0.0035, 'steel', [0, R + R * 0.42, z + back * R * 0.16]);
}

export function scooterBack(kit, look) {
  const { wheel: R, tire, deck, column, slim, twin, rails } = look;
  const thick = slim ? 0.06 : 0.088;
  const side = tire / 2 + 0.03;
  const crown = R * 2 + 0.055; // dół główki ramy
  const half = deck / 2;

  // Podest: zaokrąglona skrzynka z matą, listwami i śrubami.
  const [near, far] = [-0.31, 0.35];
  const outline = (inset, corner) => {
    const [x, a, b] = [half - inset, near + inset, far - inset];
    return [[-x + corner, a], [x - corner, a], [x, a + corner], [x, b - corner], [x - corner, b], [-x + corner, b], [-x, b - corner], [-x, a + corner]].map(([px, pz]) => [px, -pz]);
  };
  kit.slab(outline(0, 0.045), thick, TOP - 0.006 - thick / 2, 'body', 0.009);
  kit.slab(outline(0.016, 0.04), 0.005, TOP - 0.0035, 'matte', 0.001);
  kit.slab(outline(0.03, 0.03), 0.02, TOP - 0.01 - thick, 'plastic', 0.004);
  for (const s of [-1, 1]) {
    if (!slim) kit.block([0.006, 0.018, 0.5], 'accent', s * (half + 0.001), 0.2, 0.02);
    if (kit.fine) for (const z of [-0.26, -0.09, 0.09, 0.27]) kit.add(kit.cylinder(0.005, 0.005, 0.004, 6), 'steel', s * (half - 0.009), TOP - 0.004, z);
  }
  if (kit.fine) kit.rod([half - 0.004, 0.185, 0.24], [half + 0.005, 0.185, 0.24], 0.011, 'plastic'); // gniazdo ładowania

  // Szyja: od podestu do główki ramy pod kolumną.
  const steer = -WHEEL_Z + STEM_Z;
  if (rails) {
    for (const s of [-1, 1]) {
      const x = s * (half + 0.006);
      kit.hose([[s * 0.035, crown + 0.09, steer + 0.02], [s * 0.05, crown + 0.03, steer + 0.09], [x, TOP + 0.02, near + 0.06], [x, TOP + 0.004, 0.1], [x, TOP + 0.012, 0.32], [s * (side + 0.012), R + 0.09, 0.42]], 0.016, 'body', 12);
      kit.hose([[s * 0.03, crown + 0.01, steer + 0.02], [s * 0.05, crown - 0.03, steer + 0.07], [s * half * 0.8, 0.175, near + 0.05]], 0.014, 'body', 12);
    }
    kit.rod([-half, TOP + 0.015, 0.33], [half, TOP + 0.015, 0.33], 0.012, 'accent');
  } else {
    const top = crown + (slim ? 0.05 : 0.08);
    kit.plate([[near + 0.05, TOP - 0.008], [near + 0.05, TOP - thick], [near - 0.02, TOP - thick + 0.004], [steer + 0.05, crown - 0.035], [steer + 0.015, crown], [steer + 0.015, top], [steer + 0.05, top - 0.008], [near - 0.005, TOP + 0.03]], slim ? 0.05 : 0.082, 'body', 0, 0.01);
    if (kit.fine && !slim) for (const s of [-1, 1]) kit.bolts(3, 0.016, s * 0.042, 0.0045, 'steel', [0, (crown + TOP) / 2 + 0.01, (near + steer) / 2]);
  }
  const ring = Math.max(column + 0.013, twin ? 0.03 : 0);
  kit.add(kit.cylinder(ring, ring, slim ? 0.06 : 0.095), 'plastic', 0, crown + (slim ? 0.025 : 0.04), steer);

  // Tył: wahacze, amortyzatory, hamulec i błotnik.
  if (slim) for (const s of [-1, 1]) kit.plate([[far - 0.06, 0.2], [far - 0.06, 0.16], [WHEEL_Z + 0.02, R - 0.02], [WHEEL_Z + 0.025, R + 0.018], [WHEEL_Z - 0.02, R + 0.028]], 0.014, 'body', s * side);
  else {
    kit.rod([-side - 0.012, 0.19, far - 0.02], [side + 0.012, 0.19, far - 0.02], 0.016, 'dark');
    for (const s of [-1, 1]) {
      link(kit, [far - 0.02, 0.19], [WHEEL_Z, R], 0.03, 0.024, 0.018, 'accent', s * side);
      kit.shock([s * (side + 0.002), R + 0.03, WHEEL_Z - 0.05], [s * (side - 0.004), R + 0.135, far + 0.005], 0.017, 'accent', 6);
      kit.bolts(1, 0, s * (side + 0.012), 0.013, 'chrome', [0, R, WHEEL_Z]);
      kit.block([0.02, 0.07, 0.05], 'plastic', s * (side - 0.012), TOP + 0.03, far - 0.005);
    }
    // Oparcie na tylną nogę.
    kit.block([deck - 0.012, 0.026, 0.15], 'plastic', 0, 0.272, 0.36, -0.5);
    kit.block([deck - 0.05, 0.006, 0.115], 'matte', 0, 0.286, 0.352, -0.5);
  }
  brake(kit, R, tire, WHEEL_Z, -1);
  fender(kit, 'plastic', R, WHEEL_Z, R + 0.02, tire + 0.03, slim ? -0.75 : -0.35, 1.15);
  const end = [R + Math.cos(1.05) * (R + 0.03), WHEEL_Z + Math.sin(1.05) * (R + 0.03)];
  kit.block([0.085, 0.026, 0.012], 'tail', 0, end[0], end[1] + 0.006, -0.35);
}

export function scooterFront(kit, look) {
  const { wheel: R, tire, column, slim, twin } = look;
  const side = tire / 2 + 0.03;
  const crown = R * 2 + 0.03;
  if (twin) { // widelec jak w motocyklu, po jednej rurze z każdej strony koła
    for (const s of [-1, 1]) {
      const x = s * 0.1;
      const z = 0.035;
      kit.rod([x, R - 0.03, z], [x, R + 0.2, z], column + 0.009, 'dark');
      kit.rod([x, R + 0.18, z], [x, R + 0.26, z], column - 0.003, 'chrome');
      kit.rod([x, R + 0.25, z], [x, BAR_HEIGHT - 0.02, z], column, 'stem', 20);
      kit.rod([x, R + 0.245, z], [x, R + 0.265, z], column + 0.005, 'plastic');
      link(kit, [z, R], [0, R], 0.026, 0.024, 0.02, 'dark', s * (side + 0.002));
      kit.rod([s * (side - 0.02), R, 0], [s * 0.112, R, 0], 0.011, 'chrome');
    }
    for (const y of [crown + 0.07, 0.72, BAR_HEIGHT - 0.1]) kit.block([0.27, 0.042, 0.07], 'plastic', 0, y, 0.037);
  } else {
    if (slim) for (const s of [-1, 1]) {
      kit.plate([[STEM_Z - 0.026, crown + 0.03], [STEM_Z + 0.026, crown + 0.03], [STEM_Z + 0.022, crown - 0.03], [0.022, R - 0.012], [-0.014, R - 0.02], [-0.02, R + 0.012], [STEM_Z - 0.028, crown - 0.04]], 0.014, 'body', s * side);
      kit.bolts(1, 0, s * (side + 0.01), 0.012, 'chrome', [0, R, 0]);
    } else {
      const pivot = [0.112, R + 0.004];
      for (const s of [-1, 1]) {
        kit.plate([[STEM_Z - 0.034, crown + 0.035], [STEM_Z + 0.034, crown + 0.035], [pivot[0] + 0.024, R + 0.07], [pivot[0] + 0.02, R - 0.018], [pivot[0] - 0.018, R - 0.018], [pivot[0] - 0.02, R + 0.05], [STEM_Z - 0.03, crown - 0.02]], 0.016, 'accent', s * (side + 0.018));
        link(kit, pivot, [0, R], 0.024, 0.024, 0.018, 'accent', s * side);
        kit.shock([s * (side + 0.002), R + 0.022, 0.03], [s * (side + 0.002), crown + 0.012, 0.03], 0.016, 'accent', 6);
        kit.bolts(1, 0, s * (side + 0.012), 0.013, 'chrome', [0, R, 0]);
        kit.bolts(1, 0, s * (side + 0.029), 0.01, 'steel', [0, ...pivot.slice().reverse()]);
      }
    }
    kit.block([side * 2 + (slim ? 0.014 : 0.052), slim ? 0.03 : 0.042, 0.078], slim ? 'body' : 'dark', 0, crown + 0.025, STEM_Z);
    kit.add(kit.cylinder(column, column, BAR_HEIGHT - crown - 0.03, 28), 'stem', 0, (BAR_HEIGHT + crown + 0.03) / 2, STEM_Z);
    // Zawias do składania z dźwignią.
    const fold = crown + (slim ? 0.14 : 0.2);
    for (const y of [fold - 0.032, fold + 0.032]) kit.add(kit.cylinder(column + 0.011, column + 0.011, 0.02), 'plastic', 0, y, STEM_Z);
    kit.add(kit.cylinder(column + 0.005, column + 0.005, 0.06), 'dark', 0, fold, STEM_Z);
    kit.block([0.014, 0.085, 0.016], 'plastic', column + 0.017, fold - 0.01, STEM_Z + 0.006, 0.12);
    if (!slim) kit.add(kit.cylinder(column + 0.008, column + 0.008, 0.012), 'dark', 0, BAR_HEIGHT - 0.13, STEM_Z);
  }
  brake(kit, R, tire, 0, 1);
  fender(kit, 'plastic', R, 0, R + 0.02, tire + 0.03, -0.95, slim ? 0.75 : 0.5);
  for (const x of twin ? [-0.05, 0.05] : [0]) lamp(kit, x, 0.52, twin ? -0.016 : STEM_Z - column - 0.018);
  if (!kit.fine) return;
  // Linki od klamek w dół kolumny.
  const front = twin ? 0.0 : STEM_Z - column - 0.004;
  for (const [s, x] of [[-1, 0.011], [1, 0.011], [1, 0.004]]) {
    kit.hose([[s * 0.13, BAR_HEIGHT - 0.004, STEM_Z - 0.035], [s * 0.085, BAR_HEIGHT - 0.03, STEM_Z - 0.075], [s * 0.03, BAR_HEIGHT - 0.14, front - 0.03], [s * x, BAR_HEIGHT - 0.3, front], [s * x, 0.62, front], [s * 0.03, 0.5, front + 0.01], [s * (column + 0.014), crown + 0.12, STEM_Z], [s * (side + 0.004), crown - 0.02, STEM_Z + 0.045]], 0.0032, 'plastic', 5);
  }
}

// Kierownica: rura, gripy z rowkami, klamki, manetka i guziki. Środek kierownicy w (0, 0, 0).
export function rideBars(kit, cross) {
  const long = cross ? 0.35 : 0.315;
  kit.rod([-long, 0, 0], [long, 0, 0], 0.0135, 'dark', 16);
  kit.block([cross ? 0.12 : 0.066, 0.042, 0.048], 'plastic', 0, 0, 0);
  if (cross) kit.rod([-0.12, 0.045, -0.012], [0.12, 0.045, -0.012], 0.007, 'dark').rod([-0.12, 0.045, -0.012], [-0.17, 0, 0], 0.007, 'dark').rod([0.12, 0.045, -0.012], [0.17, 0, 0], 0.007, 'dark');
  for (const s of [-1, 1]) {
    const ribs = kit.fine ? 12 : 1;
    const grip = [[s * 0.188, 0], [s * 0.188, 0.024], [s * 0.194, 0.024], [s * 0.196, 0.0165]];
    for (let i = 0; i < ribs; i++) grip.push([s * (0.198 + (i * 0.116) / ribs), 0.0165], [s * (0.198 + ((i + 0.6) * 0.116) / ribs), 0.0165], [s * (0.198 + ((i + 0.7) * 0.116) / ribs), 0.0185], [s * (0.198 + ((i + 0.95) * 0.116) / ribs), 0.0185]);
    grip.push([s * 0.316, 0.021], [s * 0.324, 0.019], [s * 0.326, 0]);
    kit.turned(grip, 'rubber', [], { segments: kit.fine ? 18 : 8 });
    // Klamka hamulca z pompą.
    kit.turned([[s * 0.15, 0.014], [s * 0.15, 0.021], [s * 0.17, 0.021], [s * 0.17, 0.014]], 'plastic');
    kit.block([0.05, 0.022, 0.026], 'plastic', s * 0.146, 0.004, -0.032);
    kit.hose([[s * 0.15, 0, -0.045], [s * 0.185, -0.003, -0.064], [s * 0.24, -0.006, -0.066], [s * 0.305, -0.006, -0.06], [s * 0.312, -0.006, -0.055]], 0.0052, 'steel', 6);
  }
  if (cross) return;
  kit.block([0.034, 0.03, 0.036], 'plastic', -0.115, 0.004, 0.004); // guziki
  kit.block([0.03, 0.034, 0.03], 'plastic', 0.118, 0.002, 0.006);
  if (kit.fine) for (const [x, stuff] of [[-0.122, 'red'], [-0.108, 'green']]) kit.add(kit.cylinder(0.0045, 0.0045, 0.006, 8), stuff, x, 0.021, 0.004);
  kit.hose([[0.178, -0.008, 0.012], [0.176, -0.03, 0.018], [0.174, -0.042, 0.008]], 0.0055, 'red', 6); // manetka gazu pod kciukiem
}
