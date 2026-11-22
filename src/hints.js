// Podpowiedź na dole ekranu: co gracz może teraz zrobić (motor, sklep, napad, kratka, regał, poddanie się).
import { inShop } from './shop.js';
import { nearPlanTable } from './villa.js';
import { canUseSecretDoor } from './secretDoor.js';
import { canMount } from './bike.js';

export function hintText({ riding, bike, player, wantedLevel, heists, vent, secretDoor, prison, traffic }) {
  if (prison.status()) return prison.status(); // kara w celi albo trzymanie G
  if (traffic.driving) return traffic.hint(player);
  if (riding) return `${Math.round(Math.abs(bike.speed) * 3.6)} km/h  ·  F zsiądź`;
  if (inShop(player)) return 'B sklep z bronią';
  if (nearPlanTable(player)) return wantedLevel > 0 ? 'Kliknij: zgub policję' : 'Stół z planem napadu';
  if (heists.hint(player)) return heists.hint(player);
  if (vent.hint(player)) return vent.hint(player);
  if (canUseSecretDoor(secretDoor, player)) return secretDoor.opening ? 'F zasuń regał' : 'F przesuń regał z książkami';
  if (traffic.hint(player)) return traffic.hint(player); // trzymaj K: kradzież auta
  if (canMount(player, bike)) return 'F wsiądź na motor';
  if (wantedLevel > 0) return 'Trzymaj G: poddaj się';
  return '';
}
