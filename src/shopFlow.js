// Sklep z bronią w czasie gry: menu otwiera się po wejściu do sklepu (i klawiszem B w środku).
// Na czas zakupów myszka jest wolna, żeby dało się klikać, a gra stoi.
import { createShopMenu } from './shopMenu.js';
import { inShop, buy } from './shop.js';

// getInventory/setInventory = odczyt i zapis ekwipunku gracza, onOpen = co zrobić przy otwarciu.
export function createShopFlow({ thumbs, input, getInventory, setInventory, onOpen }) {
  let open = false;
  let wasInside = false;

  const menu = createShopMenu(thumbs, {
    onBuy(id) {
      const result = buy(getInventory(), id);
      setInventory(result.inventory);
      menu.update(result.inventory, result.message, result.ok);
    },
    onClose() {
      if (!open) return;
      open = false;
      menu.hide();
      input.keepOverlayHidden = false;
      input.lock();
    },
  });

  function openShop() {
    open = true;
    onOpen();
    input.keepOverlayHidden = true;
    document.exitPointerLock();
    menu.show(getInventory());
  }

  return {
    // Wywoływane w każdej klatce gry.
    check(player, riding) {
      const inside = !riding && inShop(player);
      if ((inside && !wasInside) || (inside && input.shopPressed)) openShop();
      wasInside = inside;
    },
  };
}
