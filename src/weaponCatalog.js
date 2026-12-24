// Wszystkie bronie w grze: statystyki, ceny i wygląd (z jakich klocków zbudować model).
// Same liczby, bez grafiki. Model buduje weaponModel.js.
//
// Białe: damage, reach (zasięg w m), angle (jak szeroko trafia), cooldown (s między ciosami).
// Palne: damage (na jeden pocisk), range (m), cooldown (s między strzałami), auto (strzela, dopóki
// trzymasz przycisk), pellets/spread (śrut: ile kulek i jak szeroko), quiet (tłumik: nikt nie słyszy),
// ammoPack/ammoPrice (paczka naboi w sklepie).

const DARK = 0x1f1f1f;
const STEEL = 0x3a3f44;
const BLACK = 0x111111;
const WOOD = 0x7b4a26;
const GOLD = 0xd4af37;
const OLIVE = 0x4b5320;
const TAN = 0xb59b6a;
const SILVER = 0xc0c4c8;

export const GROUPS = ['Białe', 'Pistolety', 'Pistolety maszynowe', 'Strzelby', 'Karabiny', 'Snajperki', 'Ciężkie'];

const melee = (name, price, damage, reach, angle, cooldown, model) => (
  { name, group: 'Białe', icon: '🔪', kind: 'melee', price, damage, reach, angle, cooldown, model }
);
const gun = (name, group, icon, price, stats, model) => ({ name, group, icon, kind: 'gun', price, ...stats, model });

const PISTOL = { body: [0.22, 0.07], barrel: 0.04, color: DARK };
const AR = { body: [0.35, 0.09], barrel: 0.3, mag: 'curved', stock: 'long', handguard: 0.2, color: DARK, accent: WOOD };

export const WEAPONS = {
  fists: { name: 'Pięści', group: 'Białe', icon: '👊', kind: 'melee', price: 0, damage: 10, reach: 1.8, angle: 0.6, cooldown: 0.4 },

  // --- białe ---
  knife: melee('Nóż', 50, 20, 2.1, 0.5, 0.45, { melee: 'knife', color: SILVER, accent: DARK }),
  pan: melee('Patelnia', 40, 22, 2, 0.7, 0.6, { melee: 'pan', color: BLACK, accent: WOOD }),
  bat: melee('Kij baseballowy', 80, 25, 2.3, 0.7, 0.7, { melee: 'bat', color: WOOD, accent: BLACK }),
  crowbar: melee('Łom', 120, 28, 2.2, 0.6, 0.7, { melee: 'crowbar', color: 0xb71c1c, accent: STEEL }),
  machete: melee('Maczeta', 250, 32, 2.4, 0.6, 0.6, { melee: 'machete', color: SILVER, accent: BLACK }),
  axe: melee('Siekiera', 350, 40, 2.3, 0.5, 0.9, { melee: 'axe', color: 0x9aa0a6, accent: WOOD }),
  katana: melee('Katana', 900, 45, 2.7, 0.6, 0.55, { melee: 'katana', color: SILVER, accent: GOLD }),

  // --- pistolety ---
  pistol: gun('Pistolet', 'Pistolety', '🔫', 300,
    { damage: 25, range: 60, cooldown: 0.25, ammoPack: 50, ammoPrice: 30 }, PISTOL),
  revolver: gun('Rewolwer', 'Pistolety', '🔫', 350,
    { damage: 45, range: 70, cooldown: 0.6, ammoPack: 30, ammoPrice: 40 },
    { body: [0.12, 0.09], barrel: 0.16, cylinder: true, color: SILVER, accent: WOOD }),
  heavyPistol: gun('Pistolet ciężki', 'Pistolety', '🔫', 600,
    { damage: 40, range: 65, cooldown: 0.4, ammoPack: 30, ammoPrice: 45 }, { body: [0.27, 0.085], barrel: 0.03, color: SILVER, accent: BLACK }),
  autoPistol: gun('Pistolet automatyczny', 'Pistolety', '🔫', 800,
    { damage: 18, range: 50, cooldown: 0.08, auto: true, ammoPack: 80, ammoPrice: 40 }, { ...PISTOL, mag: 'long', color: 0x2b2b2b, accent: 0xff6f00 }),
  silencedPistol: gun('Pistolet z tłumikiem', 'Pistolety', '🔫', 700,
    { damage: 25, range: 60, cooldown: 0.25, quiet: true, ammoPack: 50, ammoPrice: 35 }, { ...PISTOL, suppressor: 0.15 }),
  goldPistol: gun('Złoty pistolet', 'Pistolety', '🔫', 5000,
    { damage: 60, range: 80, cooldown: 0.3, ammoPack: 30, ammoPrice: 100 }, { ...PISTOL, body: [0.25, 0.08], color: GOLD, accent: 0xfafafa }),

  // --- pistolety maszynowe ---
  smg: gun('Pistolet maszynowy', 'Pistolety maszynowe', '🔫', 1200,
    { damage: 16, range: 45, cooldown: 0.08, auto: true, ammoPack: 120, ammoPrice: 60 },
    { body: [0.28, 0.08], barrel: 0.08, mag: 'long', stock: 'short', color: DARK }),
  compactSmg: gun('PM kompaktowy', 'Pistolety maszynowe', '🔫', 1000,
    { damage: 14, range: 40, cooldown: 0.06, auto: true, ammoPack: 120, ammoPrice: 55 },
    { body: [0.2, 0.09], barrel: 0.03, mag: 'long', color: STEEL }),
  tacticalSmg: gun('PM taktyczny', 'Pistolety maszynowe', '🔫', 1800,
    { damage: 18, range: 55, cooldown: 0.09, auto: true, ammoPack: 120, ammoPrice: 65 },
    { body: [0.3, 0.08], barrel: 0.1, mag: 'long', stock: 'short', scope: 0.1, color: TAN, accent: BLACK }),
  silencedSmg: gun('PM z tłumikiem', 'Pistolety maszynowe', '🔫', 2200,
    { damage: 16, range: 50, cooldown: 0.09, auto: true, quiet: true, ammoPack: 120, ammoPrice: 70 },
    { body: [0.3, 0.08], barrel: 0.06, mag: 'long', stock: 'short', suppressor: 0.22, color: OLIVE, accent: BLACK }),
  drumSmg: gun('PM bębnowy', 'Pistolety maszynowe', '🔫', 2500,
    { damage: 15, range: 45, cooldown: 0.07, auto: true, ammoPack: 150, ammoPrice: 70 },
    { body: [0.3, 0.08], barrel: 0.12, mag: 'drum', stock: 'wood', color: DARK, accent: WOOD }),

  // --- strzelby (śrut: wiele kulek naraz) ---
  shotgun: gun('Strzelba', 'Strzelby', '💥', 900,
    { damage: 12, pellets: 8, spread: 0.06, range: 30, cooldown: 0.9, ammoPack: 20, ammoPrice: 50 },
    { body: [0.3, 0.08], barrel: 0.45, mag: 'tube', pump: true, stock: 'wood', color: DARK, accent: WOOD }),
  sawedOff: gun('Obrzyn', 'Strzelby', '💥', 600,
    { damage: 14, pellets: 8, spread: 0.1, range: 18, cooldown: 0.7, ammoPack: 20, ammoPrice: 40 },
    { body: [0.18, 0.08], barrel: 0.25, double: true, color: STEEL, accent: WOOD }),
  autoShotgun: gun('Strzelba automatyczna', 'Strzelby', '💥', 3000,
    { damage: 10, pellets: 8, spread: 0.07, range: 28, cooldown: 0.3, auto: true, ammoPack: 30, ammoPrice: 80 },
    { body: [0.35, 0.1], barrel: 0.35, mag: 'drum', stock: 'long', color: BLACK }),
  combatShotgun: gun('Strzelba bojowa', 'Strzelby', '💥', 2200,
    { damage: 12, pellets: 8, spread: 0.05, range: 35, cooldown: 0.5, ammoPack: 25, ammoPrice: 60 },
    { body: [0.32, 0.09], barrel: 0.4, mag: 'tube', pump: true, stock: 'long', handguard: 0.15, color: OLIVE, accent: BLACK }),

  // --- karabiny ---
  rifle: gun('Karabin', 'Karabiny', '🎯', 1500,
    { damage: 35, range: 100, cooldown: 0.35, ammoPack: 60, ammoPrice: 70 },
    { body: [0.35, 0.08], barrel: 0.4, mag: 'short', stock: 'wood', color: WOOD, accent: DARK }),
  assaultRifle: gun('Karabin szturmowy', 'Karabiny', '🎯', 2500,
    { damage: 28, range: 90, cooldown: 0.1, auto: true, ammoPack: 90, ammoPrice: 80 }, AR),
  bullpup: gun('Karabin bullpup', 'Karabiny', '🎯', 2800,
    { damage: 26, range: 90, cooldown: 0.085, auto: true, ammoPack: 90, ammoPrice: 80 },
    { body: [0.5, 0.12], barrel: 0.12, mag: 'short', scope: 0.12, color: TAN, accent: BLACK }),
  carbine: gun('Karabinek', 'Karabiny', '🎯', 2000,
    { damage: 24, range: 80, cooldown: 0.1, auto: true, ammoPack: 90, ammoPrice: 75 },
    { body: [0.3, 0.08], barrel: 0.25, mag: 'long', stock: 'short', handguard: 0.15, scope: 0.08, color: BLACK }),
  dmr: gun('Karabin wyborowy', 'Karabiny', '🎯', 3500,
    { damage: 55, range: 140, cooldown: 0.5, ammoPack: 40, ammoPrice: 90 },
    { body: [0.38, 0.08], barrel: 0.5, mag: 'short', stock: 'long', scope: 0.28, color: OLIVE, accent: DARK }),
  goldRifle: gun('Złoty karabin', 'Karabiny', '🎯', 15000,
    { damage: 40, range: 100, cooldown: 0.09, auto: true, ammoPack: 90, ammoPrice: 150 }, { ...AR, color: GOLD, accent: DARK }),

  // --- snajperki ---
  sniper: gun('Snajperka', 'Snajperki', '🎯', 5000,
    { damage: 100, range: 250, cooldown: 1.2, ammoPack: 10, ammoPrice: 80 },
    { body: [0.4, 0.08], barrel: 0.65, mag: 'short', stock: 'long', scope: 0.35, color: OLIVE, accent: DARK }),
  heavySniper: gun('Ciężka snajperka', 'Snajperki', '🎯', 8000,
    { damage: 150, range: 300, cooldown: 1.6, ammoPack: 10, ammoPrice: 120 },
    { body: [0.5, 0.11], barrel: 0.8, mag: 'box', stock: 'long', scope: 0.4, brake: true, color: DARK, accent: STEEL }),

  // --- ciężkie ---
  lmg: gun('Karabin maszynowy', 'Ciężkie', '💣', 6000,
    { damage: 25, range: 90, cooldown: 0.07, auto: true, ammoPack: 200, ammoPrice: 150 },
    { body: [0.45, 0.11], barrel: 0.5, mag: 'box', stock: 'long', handguard: 0.2, bipod: true, color: DARK, accent: STEEL }),
  minigun: gun('Minigun', 'Ciężkie', '💣', 12000,
    { damage: 20, range: 80, cooldown: 0.035, auto: true, ammoPack: 500, ammoPrice: 300 },
    { body: [0.4, 0.16], barrel: 0.6, barrels: 6, mag: 'box', color: DARK, accent: SILVER }),
  // Tylko w Escooter Life (rocketFlow.js): burzy domy, więc w sklepie zwykłej gry jej nie ma.
  bazooka: gun('Bazooka', 'Ciężkie', '🚀', 20000,
    { damage: 200, range: 260, cooldown: 1.3, rocket: true, ammoPack: 5, ammoPrice: 500 }, { launcher: true, color: OLIVE, accent: BLACK }),
};

// Bronie, które można kupić w sklepie (wszystko poza pięściami i bazooką), w kolejności grup.
export const SHOP_ITEMS = GROUPS.flatMap((group) =>
  Object.keys(WEAPONS).filter((id) => id !== 'fists' && !WEAPONS[id].rocket && WEAPONS[id].group === group),
);
