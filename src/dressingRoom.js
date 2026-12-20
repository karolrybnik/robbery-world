// „Moja postać” w studiu: rider stoi na podeście, a gracz przebiera go w panelu po prawej (wardrobePanel.js).
import * as THREE from 'three';
import { DEFAULT_OUTFIT, WARDROBE, randomOutfit } from './outfit.js';
import { createRider } from './riderModel.js';
import { walkPose } from './riderPose.js';
import { STAGE } from './studioRoom.js';
import { createWardrobePanel } from './wardrobePanel.js';

const SPIN = 0.5; // jak szybko się obraca (radiany na sekundę)

// onChange(strój) = gracz coś zmienił.
export function createDressingRoom({ root, outfit, onChange }) {
  const stage = new THREE.Group();
  stage.position.y = STAGE;
  stage.visible = false;
  let rider = null; // budujemy dopiero przy pierwszym wejściu do szafy
  let wear = outfit;
  let stale = false; // trzeba go przebrać (najwyżej raz na klatkę, bo suwak koloru zmienia się bardzo często)
  let { view } = WARDROBE[0];
  const camera = { ...view };

  const panel = createWardrobePanel(root, (id, value) => change({ ...wear, [id]: value }), (tab) => { view = tab.view; });
  function change(next) {
    wear = next;
    stale = true;
    panel.show(wear);
  }
  root.querySelector('.studio-random').addEventListener('click', () => change(randomOutfit(wear)));
  root.querySelector('.studio-default').addEventListener('click', () => change(DEFAULT_OUTFIT));

  function dress() {
    if (!stale) return;
    stale = false;
    rider.dress(wear);
    onChange(wear);
  }

  return {
    open(room) {
      if (!rider) {
        rider = createRider(wear);
        stage.add(rider.body);
        room.add(stage);
      }
      stage.visible = true;
      root.classList.remove('hidden');
      panel.show(wear);
    },
    close() {
      if (rider) dress(); // ostatnia zmiana też się liczy
      stage.visible = false;
      root.classList.add('hidden');
    },

    // Co klatkę: ustawia ridera i kamerę studia.
    frame(dt, time, eye) {
      dress();
      rider.apply(walkPose({ time }));
      const near = Math.min(1, dt * 5);
      camera.y += (view.y - camera.y) * near;
      camera.far += (view.far - camera.far) * near;
      if (view.turn === undefined) stage.rotation.y += SPIN * dt;
      else { // pokazuje twarz albo plecy i lekko się kołysze
        const turn = view.turn + Math.sin(time * 0.8) * 0.6 - stage.rotation.y;
        stage.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * near;
      }
      eye.position.set(0, STAGE + camera.y + camera.far * 0.12, camera.far * Math.max(1, 1.5 / eye.aspect)); // w wąskim oknie dalej
      eye.lookAt(0, STAGE + camera.y, 0);
    },
  };
}
