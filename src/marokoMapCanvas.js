// Rysunek miasta z nazwami ulic: przybliżanie kółkiem, przesuwanie i wybieranie miejsca kliknięciem.
// Używa go mapa pod M (marokoMapScreen.js) i panel w klatce 18A (hall18Flow.js).
import { drawArrow } from './mapScreen.js';
import { toPoints } from './marokoMap.js';
import { PARKING } from './scooterFleet.js';
import { rails } from './railway.js';
import { PARK } from './skatepark.js';
import { court, worldPoint } from './campus.js';
import { STADIUM } from './stadium.js';
import { SCOOTERS } from './scooterTypes.js';
import { MAX_ZOOM, START_ZOOM, boundsOf, districtView, labelSpots, pickLabels, toScreen, toWorld } from './marokoStreets.js';

const COLORS = { outside: '#6b7280', grass: '#b9cfa0', path: '#e3ddcf', road: '#ffffff', main: '#ffd27a', building: '#8f8a9c', wall: '#374151', track: '#4b5563', water: '#8ec5e8' };
const DISTRICTS = [{ name: 'MAROKO-NOWINY', x: -150, z: 250 }, { name: 'SMOLNA', x: 600, z: 1300 }, { name: 'DWOREK', x: 970, z: 180 }, { name: 'KAMPUS', x: 1240, z: -60 }, { name: 'ŚRÓDMIEŚCIE', x: 1900, z: 620 }]; // duże napisy na mapie
const DETAILS = 0.12; // piksele na metr: przy mniejszym przybliżeniu nie rysujemy domów, chodników ani małych uliczek
const CLICK = 5; // gdy myszka przesunęła się o więcej pikseli, to było przesuwanie mapy, a nie kliknięcie

// getPin() = zaznaczone miejsce albo null, onPick({ x, z }) = gracz kliknął na mapie.
export function createMapCanvas({ canvas, map, getPlayer, getFleet, getYaw, getPin = () => null, onPick = () => {} }) {
  const bounds = boundsOf(map.wall);
  const spots = labelSpots(map.roads);
  const districts = [...DISTRICTS, ...map.districts.filter((d) => !DISTRICTS.some(({ name }) => name === d.name))];
  const signs = [...map.buildings.filter((b) => b.sign), { p: [1180, -120], sign: 'PUMPTRACK' }, { p: [PARK.x, PARK.z], sign: 'SKATEPARK' },
    {p:court.slice(0,2),sign:'KAMPUS • BOISKO'},{p:STADIUM.slice(0,2),sign:'STADION MIEJSKI'}];
  const pitch=[[-15,-22],[15,-22],[15,22],[-15,22]].flatMap(([x,z])=>worldPoint(court,x,z));
  let look = { zoom: 1, center: null }; // zoom 1 = całe miasto
  let moved = 0; // ile pikseli przesunęła się wciśnięta myszka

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

  function drawPin(ctx, { x, y }) {
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.font = '900 16px system-ui, sans-serif';
    write(ctx, 'MIEJSCE', x, y - 22, 0, '#dc2626');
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
    const [from, to] = [toWorld(v, 0, 0), toWorld(v, v.width, v.height)];
    const seen = { minX: from.x, maxX: to.x, minZ: from.z, maxZ: to.z }; // rysujemy tylko to, co widać
    const close = v.scale > DETAILS;

    ctx.fillStyle = COLORS.outside;
    ctx.fillRect(0, 0, v.width, v.height);
    trace(ctx, v, map.wall);
    ctx.fillStyle = COLORS.grass;
    ctx.fill();
    ctx.fillStyle = COLORS.water;
    for (const ring of map.water) {
      trace(ctx, v, ring);
      ctx.fill();
    }
    // Najpierw chodniki, potem małe ulice, na wierzchu główne.
    const order = (r) => (r.t === 'path' ? 0 : r.t === 'service' ? 1 : r.w < 7 ? 2 : 3);
    const roads = map.find.roads.inBox(seen).filter((r) => close || r.t === 'road');
    for (const r of roads.sort((a, b) => order(a) - order(b))) {
      trace(ctx, v, r.p);
      ctx.strokeStyle = [COLORS.path, COLORS.road, COLORS.road, COLORS.main][order(r)];
      ctx.lineWidth = Math.max((close ? [0.6, 1, 2, 3.5] : [0.6, 1, 1, 2.5])[order(r)], r.w * v.scale);
      ctx.stroke();
    }
    trace(ctx, v, map.skatepark);
    ctx.fillStyle = '#d1d5db';
    ctx.fill();
    for (const [ring, color] of map.sports ?? []) {
      trace(ctx, v, ring);
      ctx.fillStyle = color;
      ctx.fill();
    }
    trace(ctx,v,pitch);
    ctx.fillStyle='#a64c59';
    ctx.fill();
    ctx.strokeStyle = COLORS.track;
    ctx.lineWidth = Math.max(1.2, 5 * v.scale);
    for (const track of map.tracks) {
      trace(ctx, v, track);
      ctx.stroke();
    }
    // Tory: czarna linia z białymi kreskami.
    const lines = rails().tracks.filter((t) => t.main || (close && !t.old));
    for (const [color, wide, dash] of [['#111827', 1, []], ['#ffffff', 0.5, [8, 8]]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(3, 3 * v.scale) * wide;
      ctx.setLineDash(dash);
      for (const { flat } of lines) {
        trace(ctx, v, flat);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.building;
    for (const b of close ? map.find.buildings.inBox(seen) : []) {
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
    const named = close ? spots : spots.filter((s) => s.length * v.scale > 18); // z daleka tylko długie ulice
    for (const l of pickLabels(named, v, (text) => ctx.measureText(text).width)) write(ctx, l.name, l.x, l.y, l.angle, '#111827');
    ctx.font = `900 ${close ? 24 : 14}px system-ui, sans-serif`;
    const big = [];
    for (const d of districts) {
      const at = toScreen(v, d.x, d.z);
      if (big.some((p) => Math.abs(p.x - at.x) < (close ? 200 : 100) && Math.abs(p.y - at.y) < 18)) continue;
      big.push(at);
      write(ctx, d.name, at.x, at.y, 0, '#7c3aed');
    }
    ctx.font = 'bold 13px system-ui, sans-serif';
    for (const { name, x, z } of rails().stations) {
      const at = toScreen(v, x, z);
      write(ctx, `🚆 ${name}`, at.x, at.y - 12, 0, '#1e3a8a');
    }
    if (v.scale > 0.45) { // po przybliżeniu widać też znane miejsca
      for (const b of signs) {
        const at = toScreen(v, b.p[0], b.p[1]);
        if (at.x < 0 || at.y < 0 || at.x > v.width || at.y > v.height) continue;
        write(ctx, b.sign, at.x, at.y, 0, '#b91c1c');
      }
    }
    // Gdzie stoją hulajnogi. Napisy, które by na siebie weszły, pokazują się dopiero po przybliżeniu.
    const bikes = [];
    for (const { x, z, model } of getFleet()) {
      const at = toScreen(v, x, z);
      ctx.beginPath();
      ctx.arc(at.x, at.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#2563eb';
      ctx.fill();
      if (bikes.some((p) => Math.abs(p.x - at.x) < 170 && Math.abs(p.y - at.y) < 15)) continue;
      bikes.push(at);
      const row = v.scale < 7 && Math.hypot(x - PARKING.x, z - PARKING.z) < 25;
      write(ctx, row ? 'HULAJNOGI' : SCOOTERS[model].name, at.x, at.y + 16, 0, '#2563eb');
    }
    const player = getPlayer();
    drawArrow(ctx, toScreen(v, player.x, player.z), getYaw());
    const pin = getPin();
    if (pin) drawPin(ctx, toScreen(v, pin.x, pin.z));
  }

  window.addEventListener('resize', () => { if (canvas.clientWidth) draw(); }); // schowana mapa ma szerokość 0

  // Kółko myszy przybliża miejsce pod kursorem.
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const under = toWorld(view(), e.offsetX, e.offsetY);
    const zoom = Math.max(1, Math.min(MAX_ZOOM, look.zoom * (e.deltaY < 0 ? 1.25 : 0.8)));
    look = { ...look, zoom };
    if (zoom === 1) look.center = null; // całe miasto zawsze na środku
    else {
      const now = toWorld(view(), e.offsetX, e.offsetY);
      const v = view();
      look.center = { x: v.x + under.x - now.x, z: v.z + under.z - now.z };
    }
    draw();
  }, { passive: false });

  canvas.addEventListener('mousemove', (e) => {
    if (!(e.buttons & 1)) return;
    moved += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (look.zoom === 1) return;
    const v = view();
    look = { ...look, center: { x: v.x - e.movementX / v.scale, z: v.z - e.movementY / v.scale } };
    draw();
  });

  canvas.addEventListener('mousedown', () => { moved = 0; });
  canvas.addEventListener('click', (e) => { if (moved <= CLICK) onPick(toWorld(view(), e.offsetX, e.offsetY)); });

  return {
    draw,
    reset() { // od nowa okolica gracza
      const { x, z } = getPlayer();
      look = { zoom: START_ZOOM, center: { x, z } };
      draw();
    },
  };
}
