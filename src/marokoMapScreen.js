// Mapa Escooter Life (klawisz M): dzielnica z nazwami ulic i naszym miejscem, oraz nazwa ulicy na dole ekranu.
// Używa tego samego okna co mapa miasta (#map), tylko bez zakładek z misjami i komendami.
import { drawArrow } from './mapScreen.js';
import { toPoints } from './marokoMap.js';
import { PARKING } from './scooterFleet.js';
import { SCOOTERS } from './scooterTypes.js';
import {
  MAX_ZOOM, boundsOf, districtView, labelSpots, nearestStreet, pickLabels, streetLabel, toScreen, toWorld,
} from './marokoStreets.js';

const COLORS = { outside: '#6b7280', grass: '#b9cfa0', path: '#e3ddcf', road: '#ffffff', main: '#ffd27a', building: '#8f8a9c', wall: '#374151' };
const DISTRICTS = [{ name: 'MAROKO-NOWINY', x: -150, z: 250 }, { name: 'SMOLNA', x: 600, z: 1300 }, { name: 'DWOREK', x: 970, z: 180 }, { name: 'KAMPUS', x: 1240, z: -60 }, { name: 'ŚRÓDMIEŚCIE', x: 1900, z: 620 }]; // duże napisy na mapie
const STREET_CHECK = 0.25; // co tyle sekund sprawdzamy, przy jakiej ulicy stoimy

export function createDistrictMap({ input, map, getPlayer, getFleet }) {
  const root = document.getElementById('map');
  const canvas = root.querySelector('canvas');
  const street = document.getElementById('street');
  const bounds = boundsOf(map.wall);
  const spots = labelSpots(map.roads);
  const signs = map.buildings.filter((b) => b.sign);
  let open = false;
  let look = { zoom: 1, center: null };
  let checkIn = 0;

  const view = () => districtView(bounds, canvas.clientWidth, canvas.clientHeight, look);

  function trace(ctx, v, flat) {
    ctx.beginPath();
    for (const [x, z] of toPoints(flat)) {
      const p = toScreen(v, x, z);
      ctx.lineTo(p.x, p.y);
    }
  }

  function write(ctx, text, x, y, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function draw() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const v = view();

    ctx.fillStyle = COLORS.outside;
    ctx.fillRect(0, 0, v.width, v.height);
    trace(ctx, v, map.wall);
    ctx.fillStyle = COLORS.grass;
    ctx.fill();
    // Najpierw chodniki, potem małe ulice, na wierzchu główne.
    const order = (r) => (r.t === 'path' ? 0 : r.t === 'service' ? 1 : r.w < 7 ? 2 : 3);
    for (const r of [...map.roads].sort((a, b) => order(a) - order(b))) {
      trace(ctx, v, r.p);
      ctx.strokeStyle = [COLORS.path, COLORS.road, COLORS.road, COLORS.main][order(r)];
      ctx.lineWidth = Math.max([0.6, 1, 2, 3.5][order(r)], r.w * v.scale);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.building;
    for (const b of map.buildings) {
      trace(ctx, v, b.p);
      ctx.fill();
    }
    trace(ctx, v, map.wall);
    ctx.closePath();
    ctx.strokeStyle = COLORS.wall;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px system-ui, sans-serif';
    for (const l of pickLabels(spots, v, (text) => ctx.measureText(text).width)) write(ctx, l.name, l.x, l.y, l.angle, '#111827');
    ctx.font = '900 24px system-ui, sans-serif';
    for (const d of DISTRICTS) {
      const at = toScreen(v, d.x, d.z);
      write(ctx, d.name, at.x, at.y, 0, '#7c3aed');
    }
    ctx.font = 'bold 13px system-ui, sans-serif';
    if (look.zoom >= 2) { // po przybliżeniu widać też znane miejsca
      for (const b of signs) {
        const at = toScreen(v, b.p[0], b.p[1]);
        write(ctx, b.sign, at.x, at.y, 0, '#b91c1c');
      }
    }
    // Gdzie stoją hulajnogi. Napisy, które by na siebie weszły, pokazują się dopiero po przybliżeniu.
    const named = [];
    for (const { x, z, model } of getFleet()) {
      const at = toScreen(v, x, z);
      ctx.beginPath();
      ctx.arc(at.x, at.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#2563eb';
      ctx.fill();
      if (named.some((p) => Math.abs(p.x - at.x) < 170 && Math.abs(p.y - at.y) < 15)) continue;
      named.push(at);
      const row = v.scale < 7 && Math.hypot(x - PARKING.x, z - PARKING.z) < 25;
      write(ctx, row ? 'HULAJNOGI' : SCOOTERS[model].name, at.x, at.y + 16, 0, '#2563eb');
    }
    const player = getPlayer();
    drawArrow(ctx, toScreen(v, player.x, player.z), input.yaw);
  }

  function close() {
    if (!open) return;
    open = false;
    root.classList.add('hidden');
    input.keepOverlayHidden = false;
    input.lock();
  }

  root.querySelector('.map-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (open && (e.code === 'KeyM' || e.code === 'KeyN' || e.code === 'Escape')) close();
  });
  window.addEventListener('resize', () => { if (open) draw(); });

  // Kółko myszy przybliża miejsce pod kursorem.
  canvas.addEventListener('wheel', (e) => {
    if (!open) return;
    e.preventDefault();
    const under = toWorld(view(), e.offsetX, e.offsetY);
    const zoom = Math.max(1, Math.min(MAX_ZOOM, look.zoom * (e.deltaY < 0 ? 1.25 : 0.8)));
    look = { ...look, zoom };
    if (zoom === 1) look.center = null; // cała dzielnica zawsze na środku
    else {
      const moved = toWorld(view(), e.offsetX, e.offsetY);
      const v = view();
      look.center = { x: v.x + under.x - moved.x, z: v.z + under.z - moved.z };
    }
    draw();
  }, { passive: false });

  canvas.addEventListener('mousemove', (e) => {
    if (!open || !(e.buttons & 1) || look.zoom === 1) return;
    const v = view();
    look = { ...look, center: { x: v.x - e.movementX / v.scale, z: v.z - e.movementY / v.scale } };
    draw();
  });

  return {
    // Co klatkę: M otwiera mapę, a na dole ekranu jest nazwa ulicy.
    update(dt) {
      checkIn -= dt;
      if (checkIn <= 0) {
        checkIn = STREET_CHECK;
        const { x, z } = getPlayer();
        const name = nearestStreet(x, z, map.roads);
        street.classList.toggle('hidden', !name);
        if (name) street.textContent = streetLabel(name);
      }
      if (!input.mapPressed || open) return;
      open = true;
      look = { zoom: 1, center: null };
      input.keepOverlayHidden = true;
      document.exitPointerLock();
      root.classList.remove('hidden');
      draw();
    },
  };
}
