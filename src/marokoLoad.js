// Wczytuje plik mapy Escooter Life. null = nie udało się (zwykła gra i tak działa).
import { withPumptrack } from './pumptrack.js';
import { withRailway } from './railway.js';
import { withSkatepark } from './skatepark.js';
import { withTruck } from './truck.js';
import { joinCity } from './rybnikCity.js';

async function loadFile(name) {
  const response = await fetch(`assets/maps/${name}.json`);
  if (!response.ok) throw new Error(response.status);
  return response.json();
}

export async function loadDistrict() {
  try {
    const [center, rest] = await Promise.all([
      loadFile('maroko-nowiny'),
      loadFile('rybnik').catch((error) => console.warn('Nie udało się wczytać reszty Rybnika, jest samo centrum.', error)),
    ]);
    return joinCity(withTruck(withRailway(withSkatepark(withPumptrack(center)))), rest ?? null);
  } catch (error) {
    console.warn('Nie udało się wczytać mapy Maroko-Nowiny.', error);
    return null;
  }
}
