// Nick nad głową: tabliczka, która zawsze patrzy na nas.
import * as THREE from 'three';

const TAG = { height: 0.2, above: 0.5, near: 7 }; // metry: wielkość, jak wysoko nad szyją i od kiedy tabliczka rośnie z odległością
const SIZE = 64; // wielkość liter na obrazku

export function createNickTag(scene, nick) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `bold ${SIZE}px system-ui, sans-serif`;
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(nick).width) + 48;
  canvas.height = SIZE + 32;
  ctx.font = font; // zmiana wielkości obrazka kasuje ustawienia
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(15, 15, 18, 0.65)';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 24);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(nick, canvas.width / 2, canvas.height / 2 + 4);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, fog: false, toneMapped: false }));
  scene.add(sprite);

  return {
    // body = postać (riderModel.js), far = jak daleko od kamery.
    update(body, visible, far) {
      sprite.visible = visible;
      if (!visible) return;
      const height = TAG.height * Math.max(1, far / TAG.near);
      body.neckAt(sprite.position);
      sprite.position.y += TAG.above + height / 2;
      sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
    },
    remove() {
      sprite.removeFromParent();
      map.dispose();
      sprite.material.dispose();
    },
  };
}
