// Smuga pocisku: krótka żółta linia od lufy do miejsca trafienia.
import * as THREE from 'three';

const VISIBLE_TIME = 0.06; // sekundy

export function createTracer(scene) {
  const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xffe08a }));
  line.visible = false;
  line.frustumCulled = false;
  scene.add(line);
  return { line, timer: 0 };
}

export function showTracer(tracer, from, to) {
  const positions = tracer.line.geometry.attributes.position;
  positions.setXYZ(0, from.x, from.y, from.z);
  positions.setXYZ(1, to.x, to.y, to.z);
  positions.needsUpdate = true;
  tracer.timer = VISIBLE_TIME;
}

export function updateTracer(tracer, dt) {
  tracer.timer = Math.max(0, tracer.timer - dt);
  tracer.line.visible = tracer.timer > 0;
}

// Kilka smug naraz (np. strzały kilku policjantów). Kolejna smuga zajmuje kolejną linię.
export function createTracerPool(scene, size) {
  return { tracers: Array.from({ length: size }, () => createTracer(scene)), next: 0 };
}

export function showPooled(pool, from, to) {
  showTracer(pool.tracers[pool.next], from, to);
  pool.next = (pool.next + 1) % pool.tracers.length;
}

export function updateTracerPool(pool, dt) {
  for (const tracer of pool.tracers) updateTracer(tracer, dt);
}
