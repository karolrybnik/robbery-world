// Willa (nasza baza): regał z tajnym przejściem (F) i stół z planem w piwnicy (klik gubi policję).
import { canUseSecretDoor, toggleSecretDoor, updateSecretDoor, secretDoorBox } from './secretDoor.js';
import { nearPlanTable } from './villa.js';
import { createWanted } from './wanted.js';

// getWanted / setWanted = gwiazdki gracza (main.js).
export function createBaseFlow({ secretDoor, bookcase, hud, getWanted, setWanted }) {
  return {
    canUseDoor: (player) => canUseSecretDoor(secretDoor, player),

    toggleDoor(player) {
      toggleSecretDoor(secretDoor, player);
      hud.message(secretDoor.opening ? 'Tajne przejście otwarte!' : 'Tajne przejście zamknięte', 1.5);
    },

    nearTable: (player) => nearPlanTable(player),

    // Kliknięcie stołu gubi policję (każda liczba gwiazdek). Nowe przestępstwo i tak daje gwiazdki od nowa.
    useTable() {
      if (getWanted().level === 0) {
        hud.message('Nikt Cię nie szuka.', 1.5);
        return;
      }
      setWanted(createWanted());
      hud.message('Plan ucieczki zadziałał! Policja zgubiła trop.', 3);
    },

    // Co klatkę: regał jedzie na swoje miejsce.
    update(dt, player) {
      updateSecretDoor(secretDoor, dt, player);
      const shelf = secretDoorBox(secretDoor);
      bookcase.position.set(shelf.x, 0, shelf.z);
    },
  };
}
