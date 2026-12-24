// Budynki stadionu: klub z wieżą i ekranem, pawilon, biały mur od Gliwickiej i namioty na promenadzie.
import { FrontSide } from 'three';
import { painted } from './landmark.js';
import { createBatch, flatShape } from './batch.js';
import { boxWalls, repeated } from './placeParts.js';
import { glowAtNight } from './nightLights.js';
import { windowShader } from './districtLandscape.js';
import { BLOCKS, KIOSKS, ROAD_WALL, steps } from './stadium.js';
import { floodlit, plaster, ridge } from './stadiumShapes.js';

const COLORS = { biuro: 0xe9dcc4, wieża: 0xf4f3ee, taras: 0xe3d6bd, klub: 0xe8d3a8, zaplecze: 0xefece4, pawilon: 0xe9ece6 };
const FLOOR = 3.4; // wysokość piętra
const TEAL = 0x1f9c90;

let shared = null;
function looks() {
  return shared ??= {
    // Jedno okno na 3 × 3,4 m. Szyba jest półprzezroczysta w obrazku: po tym poznaje ją windowShader.
    windows: glowAtNight(repeated(painted('klub-okna', 256, 288, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#d8d4ca';
      c.fillRect(50, 208, 156, 8);
      c.fillStyle = '#f6f6f2';
      c.fillRect(54, 74, 148, 134);
      c.clearRect(62, 82, 63, 118);
      c.clearRect(131, 82, 63, 118);
      c.fillStyle = 'rgba(46,58,66,.35)';
      c.fillRect(62, 82, 63, 118);
      c.fillRect(131, 82, 63, 118);
    }, { roughness: 0.8, side: FrontSide })), '(1.-diffuseColor.a)*vec3(1.05,.86,.60)*(.25+.6*fract(sin(floor(vMapUv.x)*12.9898+floor(vMapUv.y)*78.233)*43758.5453))', windowShader),
    screen: glowAtNight(painted('stadion-ekran', 768, 448, (c, w, h) => {
      c.fillStyle = '#0c1420';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#123f2c';
      c.fillRect(14, 14, w - 28, 104);
      c.fillStyle = '#ffffff';
      c.font = '900 76px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('ROW RYBNIK', w / 2, 68, w - 60);
      c.font = '700 40px system-ui, sans-serif';
      c.fillStyle = '#f5cf3a';
      c.fillText('BIEG 7', w / 2, 154);
      c.textAlign = 'left';
      [['#d92d2d', 'A', '3'], ['#2f62d9', 'B', '1'], ['#f4f4f4', 'C', '2'], ['#f0cf2e', 'D', '0']].forEach(([helmet, gate, points], i) => { // kolory kasków w biegu
        const y = 214 + i * 60;
        c.fillStyle = helmet;
        c.beginPath();
        c.arc(210, y, 20, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#e8edf2';
        c.fillText(`Pole ${gate}`, 262, y + 2);
        c.fillText(`${points} pkt`, 470, y + 2);
      });
    }, { roughness: 0.4, emissive: 0x20262c }), 'diffuseColor.rgb*1.5'),
    awning: floodlit(repeated(painted('markiza', 64, 64, (c) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = '#c8322e';
      c.fillRect(0, 0, 32, 64);
    }))),
    roof: floodlit(texturedRoof()),
  };
}
const texturedRoof = () => repeated(painted('papa', 128, 128, (c, w, h, random) => {
  c.fillStyle = '#8b8d8c';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) {
    c.fillStyle = i % 2 ? '#ffffff16' : '#0000001c';
    c.fillRect(w * random(), h * random(), 2, 2);
  }
  c.fillStyle = '#6f716f';
  c.fillRect(0, 0, w, 3);
}));

const middle = ([a, b]) => (a + b) / 2;
const corners = ({ v, u }) => [[v[0], u[0]], [v[1], u[0]], [v[1], u[1]], [v[0], u[1]]];

function block({ box }, ground, walls, glazed, roofs, b) {
  const { v, u, h, windows } = b;
  const low = Math.min(...corners(b).map(([x, z]) => ground(x, z))) - 0.5;
  const color = COLORS[b.name];
  const top = windows * FLOOR;
  if (windows) boxWalls(glazed, v, u, [0, top], color, [3, FLOOR]);
  if (low < 0) boxWalls(walls, v, u, [low, 0], 0xa8a297);
  boxWalls(walls, v, u, [top, h], color);
  flatShape(roofs, corners(b), h, 4, b.name === 'pawilon' ? 0xffffff : 0xc4c4c0);
  const edge = b.name === 'pawilon' ? 0x2e7d5b : 0x74777a; // pawilon ma zielone obramowanie
  for (const x of v) box([x, h + 0.14, middle(u)], [0.26, 0.42, u[1] - u[0] + 0.26], edge);
  for (const z of u) box([middle(v), h + 0.14, z], [v[1] - v[0] + 0.26, 0.42, 0.26], edge);
}

export function buildClub(m, ground) {
  const { box, beam, panel, root } = m;
  const look = looks();
  const [walls, glazed, roofs, white] = Array.from({ length: 4 }, createBatch);
  for (const b of BLOCKS) block(m, ground, walls, glazed, roofs, b);
  const find = (name) => BLOCKS.find((b) => b.name === name);
  // Ekran na wieży, zwrócony do toru.
  const tower = find('wieża');
  const front = tower.u[1];
  box([middle(tower.v), 10.4, front + 0.12], [10.4, 6.4, 0.24], 0x23282d);
  panel([middle(tower.v), 10.4, front + 0.26], 9.8, 5.7, look.screen, 0xffffff, 0);
  // Taras: barierka, markizy i stoliki od strony toru.
  const terrace = find('taras');
  for (const v of steps(...terrace.v, 2.2)) beam([v, terrace.h, terrace.u[1] - 0.2], [v, terrace.h + 1.1, terrace.u[1] - 0.2], 0.03, 0x8d9499);
  beam([terrace.v[0], terrace.h + 1.1, terrace.u[1] - 0.2], [terrace.v[1], terrace.h + 1.1, terrace.u[1] - 0.2], 0.035, 0x8d9499);
  for (const v of [-64, -51, -43]) box([v, 3.05, -88.9], [6.4, 0.1, 2.6], TEAL, [0.2, 0, 0]);
  // Kominki i skrzynie na dachach.
  for (const [v, u, h] of [[-14, -97, 7.6], [2, -96, 7.6], [-18, -112, 7.6], [-13, -123, 7.6], [-64, -98, 7]]) box([v, h + 0.7, u], [1.1, 1.4, 1.6], 0xb98a63);
  for (const v of [-66, -61, -56]) box([v, 4.75, -65], [1.6, 0.5, 20], 0xdfe5e2);
  // Mur od ulicy.
  ridge(white, ground, (u) => [ROAD_WALL.v + 0.12, u], (u) => [ROAD_WALL.v - 0.12, u], steps(ROAD_WALL.from, ROAD_WALL.to, 3), 2.5, { color: 0xf0efe8 });
  // Namioty w biało-czerwone pasy.
  for (const { v, u, h } of KIOSKS) {
    const y = ground(middle(v), middle(u));
    boxWalls(white, v, u, [y - 0.3, y + h], 0xf3efe6);
    for (const side of [-1, 1]) {
      const wide = (u[1] - u[0]) / 2 + 0.35;
      box([middle(v), y + h + 0.42, middle(u) + (side * wide) / 2], [v[1] - v[0] + 0.5, 0.07, wide * 1.12], 0xffffff, [side * 0.42, 0, 0], look.awning);
    }
  }
  walls.addTo(root, plaster(), { shadow: true });
  white.addTo(root, plaster(), { shadow: true });
  glazed.addTo(root, look.windows, { shadow: true });
  roofs.addTo(root, look.roof, { shadow: true });
}
