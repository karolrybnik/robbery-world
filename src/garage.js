// Nasze pojazdy: czerwony motor na start i drogie pojazdy z salonu (telefon → Salon).
// Kupione stoją w garażu, a w telefonie (Garaż) wybieramy, którym jeździmy. Same liczby, bez grafiki.
import { CAR } from './traffic.js';

// Wspólne liczby aut (jak ukradzione auto). spec w pojeździe je nadpisuje.
// Kamera w aucie z salonu jest za autem i nad nim (seatOffset metrów z tyłu, eyeHeight w górę), żeby było je widać.
export const CAR_BASE = { ...CAR, eyeHeight: 2.6, seatOffset: 6, mountDistance: 3.2, dismountDistance: 2.2 };

// kind: 'bike' (motor z klocków w kolorze color) albo 'car' (auto 3D z assets/cars/<id>.glb, length = długość w metrach).
// spec = czym różni się od zwykłego motoru (bike.js BIKE) albo auta (CAR_BASE).
export const VEHICLES = {
  motor: { name: 'Czerwony motor', kind: 'bike', price: 0, color: 0xd00000, spec: {} },
  scigacz: { name: 'Ścigacz', kind: 'bike', price: 30000, color: 0x1d4ed8, spec: { maxSpeed: 32, accel: 14, turnRate: 2 } },
  'hatchback-sports': { name: 'Mały sportowiec', kind: 'car', price: 45000, length: 3.8, spec: { maxSpeed: 30, accel: 10 } },
  zloty: { name: 'Złoty motor', kind: 'bike', price: 75000, color: 0xd4af37, spec: { maxSpeed: 38, accel: 17, turnRate: 2.1 } },
  'sedan-sports': { name: 'Sportowy sedan', kind: 'car', price: 90000, length: 4.4, spec: { maxSpeed: 34, accel: 12, turnRate: 1.6 } },
  'suv-luxury': {
    name: 'Luksusowy SUV', kind: 'car', price: 120000, length: 4.6, spec: { maxSpeed: 30, accel: 11, radius: 1.4, eyeHeight: 3 },
  },
  race: { name: 'Wyścigówka', kind: 'car', price: 250000, length: 4.6, spec: { maxSpeed: 44, accel: 18, turnRate: 1.9 } },
  'race-future': {
    name: 'Bolid przyszłości', kind: 'car', price: 500000, length: 4.8, spec: { maxSpeed: 52, accel: 22, turnRate: 2.1 },
  },
};
export const STARTER = 'motor';
export const SALON = Object.keys(VEHICLES).filter((id) => VEHICLES[id].price > 0); // co sprzedaje salon (od najtańszego)
// Wszystkie auta 3D do wczytania: z salonu, auto Franklina (suv), auta na ulicach i radiowóz.
export const CAR_MODELS = [
  ...Object.keys(VEHICLES).filter((id) => VEHICLES[id].kind === 'car'), 'suv', 'sedan', 'taxi', 'truck', 'van', 'police',
];

export const vehicleOf = (bike) => VEHICLES[bike.model ?? STARTER] ?? VEHICLES[STARTER];
export const isCar = (bike) => vehicleOf(bike).kind === 'car';
export const kmh = (speed) => Math.round(speed * 3.6); // m/s → km/h

// Pojazdy w garażu (stary zapis ekwipunku nie ma listy: wtedy tylko motor).
export const ownedVehicles = (inventory) => inventory.vehicles ?? [STARTER];

// Kupno w salonie. Zwraca { ok, inventory, message }.
export function buyVehicle(inventory, id) {
  const v = VEHICLES[id];
  const owned = ownedVehicles(inventory);
  if (!v || v.price === 0) return { ok: false, inventory, message: 'Tego salon nie sprzedaje.' };
  if (owned.includes(id)) return { ok: false, inventory, message: `${v.name} już stoi w twoim garażu.` };
  if (inventory.money < v.price) {
    return { ok: false, inventory, message: `Za mało kasy: brakuje ${v.price - inventory.money} $. Zrób jakiś napad!` };
  }
  const next = { ...inventory, money: inventory.money - v.price, vehicles: [...owned, id] };
  return { ok: true, inventory: next, message: `Kupiono: ${v.name}! Jest w garażu (telefon → Garaż).` };
}
