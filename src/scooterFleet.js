// Wszystkie hulajnogi na mapie: Joyor T10 przy starcie i dwa rzędy innych modeli przed blokiem Orzepowicka 18.
import { canMountScooter, createScooter } from './scooter.js';
import { SCOOTERS } from './scooterTypes.js';

// Trawnik między blokiem a chodnikiem. Rzędy stoją wzdłuż ściany, a hulajnogi patrzą na ulicę.
export const PARKING = { x: -178.9, z: -110.6, along: [-0.2186, 0.9758], gap: 2.1, heading: 1.35, inRow: 22, rows: [1.3, -1.7] }; // rows = o ile metrów rząd jest bliżej ulicy

export function createFleet() {
  const parked = Object.keys(SCOOTERS).filter((model) => model !== 't10');
  const { x, z, along, gap, heading, inRow, rows } = PARKING;
  return [createScooter(), ...parked.map((model, i) => {
    const s = ((i % inRow) - (inRow - 1) / 2) * gap;
    const out = rows[Math.floor(i / inRow)];
    return createScooter({ x: x + along[0] * s - Math.sin(heading) * out, z: z + along[1] * s - Math.cos(heading) * out, heading, model });
  })];
}

// Modele na listy do wyboru (studio, klatka 18A): osobno e-crossy i hulajnogi, po kolei według nazwy.
export function groupModels(models) {
  const sorted = [...models].sort((a, b) => SCOOTERS[a].name.localeCompare(SCOOTERS[b].name));
  return { ecross: sorted.filter((m) => SCOOTERS[m].ecross), scooter: sorted.filter((m) => !SCOOTERS[m].ecross) };
}

// Na którą hulajnogę można teraz wsiąść: numer najbliższej albo -1.
export function reachable(player, fleet) {
  const far = (s) => Math.hypot(player.x - s.x, player.z - s.z);
  return fleet.reduce((best, s, i) => (canMountScooter(player, s) && (best < 0 || far(s) < far(fleet[best])) ? i : best), -1);
}
