// Obraz gry: rysowanie 3D, scena i kamera (oczy gracza), zawsze na całe okno.
import * as THREE from 'three';

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); // laptop z dwiema kartami ma użyć szybszej
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 500);
  camera.rotation.order = 'YXZ'; // najpierw obrót w bok, potem w górę/dół
  scene.add(camera); // potrzebne, żeby było widać rękę przyczepioną do kamery
  fitToWindow(renderer, camera);
  return { renderer, scene, camera };
}

// Obraz gry zawsze na całe okno (także po zmianie rozmiaru okna).
export function fitToWindow(renderer, camera) {
  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();
}
