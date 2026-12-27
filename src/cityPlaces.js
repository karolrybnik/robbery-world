// Znane miejsca Rybnika z własnymi modelami: ratusz, bazylika, dworzec, galerie i hale. Tylko w dokładnej grafice.
import { basilica } from './basilica.js';
import { mall } from './mallModel.js';
import { station, townHall } from './townHall.js';
import { cottage, substation } from './orzepowickaHouses.js';
import { placeKind } from './mallPlan.js';
import { frontEdge } from './marokoFacades.js';

// Rysuje budynek i zwraca true. false = zwykły dom. pilot = ściany z oknami z districtModel.js.
export function cityPlace(scene, b, ring, base, pilot) {
  const kind = placeKind(b, ring);
  if (!kind) return false;
  if (kind === 'basilica') basilica(scene, b, base);
  if (kind === 'substation') substation(scene, b, ring, base);
  if (kind === 'cottage') cottage(scene, b, ring, base);
  if (kind === 'mall' || kind === 'hall') mall(scene, b, ring, base);
  if (kind === 'townHall' || kind === 'station') {
    const { t, sign, ...plain } = b;
    if (!pilot?.add(plain, ring, base)) return false;
    if (kind === 'townHall') townHall(scene, b, ring, base);
    else station(scene, b, frontEdge(b, ring), base);
  }
  return true; // 'plant' rysuje powerPlant.js, bo kominy widać z drugiego końca miasta
}
