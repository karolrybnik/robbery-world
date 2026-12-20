// Mapa Escooter Life (klawisz M): dzielnica z nazwami ulic i naszym miejscem, oraz nazwa ulicy na dole ekranu.
// Używa tego samego okna co mapa miasta (#map), tylko bez zakładek z misjami i komendami.
import { createMapCanvas } from './marokoMapCanvas.js';
import { NEAR_STREET, nearestStreet, streetLabel } from './marokoStreets.js';

const STREET_CHECK = 0.25; // co tyle sekund sprawdzamy, przy jakiej ulicy stoimy

export function createDistrictMap({ input, map, getPlayer, getFleet }) {
  const root = document.getElementById('map');
  const city = createMapCanvas({ canvas: root.querySelector('canvas'), map, getPlayer, getFleet, getYaw: () => input.yaw });
  const street = document.getElementById('street');
  let open = false;
  let checkIn = 0;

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

  return {
    // Co klatkę: M otwiera mapę, a na dole ekranu jest nazwa ulicy.
    update(dt) {
      checkIn -= dt;
      if (checkIn <= 0) {
        checkIn = STREET_CHECK;
        const { x, z } = getPlayer();
        const name = nearestStreet(x, z, map.find.roads.near(x, z, NEAR_STREET));
        street.classList.toggle('hidden', !name);
        if (name) street.textContent = streetLabel(name);
      }
      if (!input.mapPressed || open) return;
      open = true;
      input.keepOverlayHidden = true;
      document.exitPointerLock();
      root.classList.remove('hidden');
      city.reset();
    },
  };
}
