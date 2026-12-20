// Gdzie na e-crossie są naklejki, LED-y i VESC ze studia. Zakłada je scooterExtras.js (on = dokłada jedną część).
import * as THREE from 'three';
import { ecrossShape } from './ecrossFrame.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function ecrossStickers(group, front, look, on) {
  const { panel, panelX, plate } = ecrossShape(look);
  const size = 0.1;
  const z = (panel[0][0] + panel[3][0]) / 2 + 0.01;
  return {
    stickStem: [on(front, new THREE.PlaneGeometry(0.14, 0.14), 0, plate.y + 0.005, plate.z - 0.01, plate.tilt, Math.PI)],
    stickSide: [-1, 1].map((x) => on(group, new THREE.PlaneGeometry(size, size), x * (panelX + 0.002), look.seatY - 0.22, z, 0, (x * Math.PI) / 2)),
    stickTop: [on(group, new THREE.PlaneGeometry(0.11, 0.11), 0, look.seatY + 0.081, 0.62, -Math.PI / 2 - 0.2)],
  };
}

export function ecrossLeds(group, front, look, on) {
  const { pivot, rake } = ecrossShape(look);
  const { wheel, rear, tire, base, barY } = look;
  for (const x of [-1, 1]) {
    on('ledDeck', group, box(0.008, 0.014, 0.32), x * 0.107, pivot[1] - 0.005, -0.04);
    const length = barY - wheel - 0.16;
    on('ledStem', front, box(0.01, length, 0.006), x * 0.08, (wheel + barY) / 2, -rake / 2 - 0.03, Math.atan2(rake, barY - wheel - 0.07));
    for (const [parent, r, z, width] of [[front, wheel, -rake, tire], [group, rear, base, tire * 1.1]]) {
      on('ledWheels', parent, new THREE.TorusGeometry(r - tire - 0.01, 0.007, 6, 32), x * (width / 2 - 0.016), r, z, 0, Math.PI / 2);
    }
    on('ledBars', front, box(0.1, 0.01, 0.01), x * 0.08, barY + 0.012, 0.016);
  }
}
