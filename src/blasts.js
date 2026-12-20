// Wybuchy, iskry, konfetti i meteoryty w Escooter Life. Wielka bomba: nukeCloud.js.
import * as THREE from 'three';

const BITS = 2400; // tyle iskier i konfetti naraz
const BALLS = 14; // tyle kul ognia naraz
const FAR = -999; // schowane pod ziemią
const FIRE = [0xfff3b0, 0xffb020, 0xff5a1f, 0x444444];
export const PARTY = [0xf43f5e, 0xfacc15, 0x22c55e, 0x38bdf8, 0xa855f7, 0xffffff];

const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });

export function createBlasts(scene) {
  const places = new Float32Array(BITS * 3).fill(FAR);
  const colors = new Float32Array(BITS * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const cloud = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.35, vertexColors: true, fog: false }));
  cloud.frustumCulled = false;
  const bits = Array.from({ length: BITS }, () => ({ left: 0, vx: 0, vy: 0, vz: 0, fall: 0 }));
  let nextBit = 0;

  const ball = new THREE.SphereGeometry(1, 20, 14);
  const balls = Array.from({ length: BALLS }, () => ({ mesh: new THREE.Mesh(ball, glow(0xffa030)), time: 1, size: 1 }));
  let nextBall = 0;
  const rock = new THREE.IcosahedronGeometry(1, 0);
  const meteors = Array.from({ length: 8 }, () => ({ mesh: new THREE.Mesh(rock, glow(0xff6a1a)), left: 0 }));

  scene.add(cloud, ...[...balls, ...meteors].map(({ mesh }) => mesh));
  for (const { mesh } of [...balls, ...meteors]) mesh.visible = false;
  const tint = new THREE.Color();

  function burst({ x, y, z }, { count = 60, speed = 9, up = 4, fall = 9, life = 1.6, palette = FIRE } = {}) {
    for (let k = 0; k < count; k++) {
      const i = nextBit;
      nextBit = (nextBit + 1) % BITS;
      const [turn, rise] = [Math.random() * Math.PI * 2, Math.acos(Math.random() * 2 - 1)];
      const v = speed * (0.4 + Math.random() * 0.6);
      bits[i] = { left: life * (0.6 + Math.random() * 0.4), vx: Math.cos(turn) * Math.sin(rise) * v, vy: Math.cos(rise) * v + up, vz: Math.sin(turn) * Math.sin(rise) * v, fall };
      places.set([x, y, z], i * 3);
      tint.set(palette[k % palette.length]).toArray(colors, i * 3);
    }
    geometry.attributes.color.needsUpdate = true;
  }

  function boom(spot, size = 3) {
    const one = balls[nextBall];
    nextBall = (nextBall + 1) % BALLS;
    Object.assign(one, { time: 0, size });
    one.mesh.position.set(spot.x, spot.y, spot.z);
    burst(spot, { count: 30 + size * 12, speed: 4 + size * 2 });
  }

  return {
    boom,
    burst,
    // Meteoryt leci z nieba prosto w spot, potem wywołuje onLand(spot).
    meteor(spot, onLand) {
      const free = meteors.find((m) => m.left <= 0);
      if (free) Object.assign(free, { left: 1.4, spot, onLand });
    },
    update(dt) {
      for (let i = 0; i < BITS; i++) {
        const b = bits[i];
        if (b.left <= 0) continue;
        b.left -= dt;
        b.vy -= b.fall * dt;
        places[i * 3] += b.vx * dt;
        places[i * 3 + 1] = b.left <= 0 ? FAR : Math.max(0.05, places[i * 3 + 1] + b.vy * dt);
        places[i * 3 + 2] += b.vz * dt;
      }
      geometry.attributes.position.needsUpdate = true;
      for (const one of balls) {
        one.time = Math.min(1, one.time + dt * 2.2);
        one.mesh.visible = one.time < 1;
        one.mesh.scale.setScalar(one.size * (0.2 + 0.8 * Math.sqrt(one.time)));
        one.mesh.material.opacity = 0.85 * (1 - one.time);
        one.mesh.material.color.setHex(one.time < 0.25 ? 0xfff0a0 : 0xff7a20);
      }
      for (const m of meteors) {
        if (m.left <= 0) continue;
        m.left -= dt;
        m.mesh.visible = m.left > 0;
        m.mesh.position.set(m.spot.x + m.left * 28, m.left * 55, m.spot.z - m.left * 18);
        m.mesh.rotation.x += dt * 6;
        burst(m.mesh.position, { count: 3, speed: 2, up: 0, fall: 0, life: 0.7 });
        if (m.left <= 0) m.onLand(m.spot);
      }
    },
  };
}
