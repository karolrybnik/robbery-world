// Okno mapy (klawisz M): u góry zakładki "Mapa", "Misje" i "Komendy", pod spodem mapa świata z naszym miejscem.
// Na czas oglądania mapy myszka jest wolna (jak w sklepie), a gra stoi.
import { mapItems, mapView, toMap } from './worldMap.js';
import { COMMANDS } from './commands.js';

const COLORS = {
  background: '#1b2430', desert: '#d9c08a', city: '#7d8f6a', fortuna: '#cfc6b4', road: '#3d3d3d',
  building: '#e7e1d6', wall: '#6b7280', label: '#ffffff', player: '#ff3b3b',
  heist: '#ffd400', mission: '#f472b6', shop: '#ff8c00', police: '#4f8cff', base: '#22c55e', place: '#e5e7eb',
};

function fillRect(ctx, view, r, color) {
  const a = toMap(view, r.x - r.w / 2, r.z - r.d / 2);
  ctx.fillStyle = color;
  ctx.fillRect(a.x, a.y, r.w * view.scale, r.d * view.scale);
}

// marker = miejsce misji { x, z, name } albo null.
function drawMap(canvas, player, yaw, marker) {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const view = mapView(canvas.clientWidth, canvas.clientHeight);
  const items = mapItems();

  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  fillRect(ctx, view, items.desert, COLORS.desert);
  fillRect(ctx, view, items.city, COLORS.city);
  fillRect(ctx, view, items.fortuna, COLORS.fortuna);
  for (const r of items.roads) fillRect(ctx, view, r, COLORS.road);
  for (const b of items.buildings) fillRect(ctx, view, b, COLORS.building);
  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 2;
  for (const w of items.walls) {
    const a = toMap(view, w.x - w.w / 2, w.z - w.d / 2);
    ctx.strokeRect(a.x, a.y, w.w * view.scale, w.d * view.scale);
  }

  // Miejsca: kolorowa kropka i podpis.
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const places = marker ? [...items.places, { ...marker, kind: 'mission' }] : items.places;
  for (const p of places) {
    const at = toMap(view, p.x, p.z);
    ctx.fillStyle = COLORS[p.kind];
    ctx.beginPath();
    ctx.arc(at.x, at.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.strokeText(p.name, at.x, at.y - 9);
    ctx.fillStyle = COLORS.label;
    ctx.fillText(p.name, at.x, at.y - 9);
  }

  drawArrow(ctx, toMap(view, player.x, player.z), yaw);
}

// My: czerwona strzałka w stronę, w którą patrzymy. me = miejsce na obrazku { x, y }.
export function drawArrow(ctx, me, yaw) {
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(-yaw);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fillStyle = COLORS.player;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Zakładka Komendy: każda komenda z tym, co trzeba dopisać, i opisem.
function listCommands(list) {
  for (const c of COMMANDS) {
    const row = document.createElement('div');
    const code = document.createElement('code');
    code.textContent = c.args ? `${c.name} ${c.args}` : c.name;
    row.append(code, ` — ${c.help}`);
    list.appendChild(row);
  }
}

// Karta misji: napis i przycisk zależą od tego, czy misja jest jeszcze nie grana, w trakcie, czy ukończona.
const CARD = {
  off: { status: 'Gotowa', button: '▶ Start' },
  playing: { status: 'W trakcie', button: '↺ Od nowa' },
  done: { status: 'Ukończona ✔', button: '▶ Zagraj ponownie' },
  locked: { status: 'Najpierw poprzednia misja', button: '🔒 Zamknięta' },
};

// getPlayer() = gdzie jesteśmy. missions = misje (missionFlow.js): status(id), start(id), marker().
export function createMapScreen({ input, getPlayer, missions }) {
  const root = document.getElementById('map');
  const canvas = root.querySelector('canvas');
  const tabs = root.querySelectorAll('.map-tab');
  const pages = {
    map: root.querySelector('.map-page'), missions: root.querySelector('.missions-page'), commands: root.querySelector('.commands-page'),
  };
  listCommands(root.querySelector('.commands-list'));
  const cards = [...root.querySelectorAll('.mission-card')];
  let open = false;

  // Każda karta misji: napis (Gotowa / W trakcie / Ukończona / zamknięta) i przycisk.
  function showMission() {
    for (const card of cards) {
      const status = missions.status(card.dataset.mission);
      const text = card.querySelector('.mission-status');
      text.textContent = CARD[status].status;
      text.classList.toggle('done', status === 'done');
      const button = card.querySelector('.mission-start');
      button.textContent = CARD[status].button;
      button.disabled = status === 'locked'; // misje po kolei
      card.classList.toggle('locked', status === 'locked');
    }
  }

  function show(page) {
    for (const tab of tabs) tab.classList.toggle('active', tab.dataset.page === page);
    for (const [name, el] of Object.entries(pages)) el.classList.toggle('hidden', name !== page);
    if (page === 'map') drawMap(canvas, getPlayer(), input.yaw, missions.marker());
    if (page === 'missions') showMission();
  }

  function close() {
    if (!open) return;
    open = false;
    root.classList.add('hidden');
    input.keepOverlayHidden = false;
    input.lock();
  }

  for (const tab of tabs) tab.addEventListener('click', () => show(tab.dataset.page));
  root.querySelector('.map-close').addEventListener('click', close);
  for (const card of cards) {
    card.querySelector('.mission-start').addEventListener('click', () => {
      close();
      missions.start(card.dataset.mission);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (open && (e.code === 'KeyM' || e.code === 'Escape')) close();
  });
  window.addEventListener('resize', () => {
    if (open && !pages.map.classList.contains('hidden')) drawMap(canvas, getPlayer(), input.yaw, missions.marker());
  });

  return {
    // Co klatkę: M otwiera mapę.
    check() {
      if (!input.mapPressed || open) return;
      open = true;
      input.keepOverlayHidden = true;
      document.exitPointerLock();
      root.classList.remove('hidden');
      show('map');
    },
  };
}
