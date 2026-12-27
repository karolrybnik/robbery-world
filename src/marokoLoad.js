// Wczytuje plik mapy Escooter Life. null = nie udało się (zwykła gra i tak działa).
import { withPassage } from './orzepowickaPassage.js';
import { withPumptrack } from './pumptrack.js';
import { withRailway } from './railway.js';
import { withSkatepark } from './skatepark.js';
import { withStadium } from './stadium.js';
import { withTruck } from './truck.js';
import { joinCity } from './rybnikCity.js';
import { parkingCars } from './estateParking.js';
import { loadTerrain, setTerrain } from './terrain.js';
import { setWater } from './lake.js';

async function loadFile(name) {
  const response = await fetch(`assets/maps/${name}.json`);
  if (!response.ok) throw new Error(response.status);
  return response.json();
}

export async function loadDistrict() {
  try {
    const [center, rest, terrain, rails] = await Promise.all([
      loadFile('maroko-nowiny'),
      loadFile('rybnik').catch((error) => console.warn('Nie udało się wczytać reszty Rybnika, jest samo centrum.', error)),
      loadTerrain(),
      loadFile('rybnik-rails').catch((error) => console.warn('Nie udało się wczytać torów, pociągów nie będzie.', error)),
    ]);
    const city = withRailway(joinCity(withTruck(withSkatepark(withPumptrack(withPassage(center)))), rest ? withStadium(rest) : null), rails);
    setTerrain(terrain);
    if (terrain) setWater(city); // na płaskiej mapie awaryjnej woda jest tylko narysowana
    city.parked = parkingCars();
    return city;
  } catch (error) {
    console.warn('Nie udało się wczytać mapy Maroko-Nowiny.', error);
    return null;
  }
}
