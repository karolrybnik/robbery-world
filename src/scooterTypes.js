// Prawdziwe hulajnogi w Escooter Life: marka, model, prędkość podawana przez producenta (oprócz Thundera 3) i wygląd (spisany ze zdjęć).
// top = najwyższa prędkość na liczniku (km/h). dual: true = dwa silniki, czyli M zmienia Single/Dual.
// display = wygląd licznika (scooterDisplays.js).
// look: body = kolor ramy, accent = kolor dodatków, stem = kolor kolumny, wheel = promień koła (m), tire = szerokość opony,
// deck = szerokość podestu, column = grubość kolumny, light = kolor światełek pod podestem.
// twin = dwie rury zamiast jednej kolumny, rails = rama z rur, slim = cienka, lekka hulajnoga miejska.

const BLACK = 0x1c1c1f;

export const SCOOTERS = {
  t10: {
    brand: 'JOYOR', name: 'Joyor T10', display: 'joyor', top: 84, dual: true,
    look: { body: BLACK, accent: 0xe5391f, stem: BLACK, wheel: 0.13, tire: 0.085, deck: 0.21, column: 0.028 },
  },
  thunder3: {
    brand: 'DUALTRON', name: 'Dualtron Thunder 3', display: 'ey4', top: 200, dual: true, // celowo w grze (prawdziwy jedzie ok. 100)
    look: { body: 0x17181b, accent: 0x8d939c, stem: 0x17181b, wheel: 0.14, tire: 0.11, deck: 0.27, column: 0.036, light: 0x7c3aed },
  },
  g2max: {
    brand: 'KUKIRIN', name: 'KuKirin G2 Max', display: 'kukirin', top: 55, dual: false,
    look: { body: BLACK, accent: 0xf07a1a, stem: BLACK, wheel: 0.13, tire: 0.085, deck: 0.22, column: 0.028 },
  },
  g3pro: {
    brand: 'KUKIRIN', name: 'KuKirin G3 Pro', display: 'kukirin', top: 65, dual: true,
    look: { body: BLACK, accent: 0xf07a1a, stem: 0xf07a1a, wheel: 0.13, tire: 0.09, deck: 0.24, column: 0.03 },
  },
  g4max: {
    brand: 'KUKIRIN', name: 'KuKirin G4 Max', display: 'kukirin', top: 86, dual: true,
    look: { body: BLACK, accent: 0xd99a2b, stem: BLACK, wheel: 0.152, tire: 0.1, deck: 0.26, column: 0.034, light: 0xf59e0b },
  },
  wolfgtr: {
    brand: 'KAABO', name: 'Kaabo Wolf King GTR', display: 'kaabo', top: 105, dual: true,
    look: { body: 0x18181a, accent: 0xe0a91c, stem: 0xe0a91c, wheel: 0.152, tire: 0.11, deck: 0.27, column: 0.024, twin: true },
  },
  vsett10: {
    brand: 'VSETT', name: 'VSETT 10+', display: 'vsett', top: 80, dual: true,
    look: { body: 0xf2bd1d, accent: 0xf2bd1d, stem: BLACK, wheel: 0.13, tire: 0.09, deck: 0.24, column: 0.03 },
  },
  burne2: {
    brand: 'NAMI', name: 'NAMI Burn-E 2 Max', display: 'nami', top: 96, dual: true,
    look: { body: 0x141416, accent: 0x2b2d31, stem: 0x141416, wheel: 0.14, tire: 0.11, deck: 0.26, column: 0.034, rails: true, light: 0xdc2626 },
  },
  inmotionrs: {
    brand: 'INMOTION', name: 'InMotion RS', display: 'inmotion', top: 110, dual: true,
    look: { body: 0x2a2c30, accent: 0xff7a1a, stem: 0x2a2c30, wheel: 0.14, tire: 0.1, deck: 0.27, column: 0.038, rails: true },
  },
  maxg2: {
    brand: 'SEGWAY', name: 'Segway Ninebot Max G2', display: 'segway', top: 25, dual: false,
    look: { body: 0x3a3d42, accent: 0xc9b458, stem: 0x3a3d42, wheel: 0.127, tire: 0.065, deck: 0.19, column: 0.03, slim: true },
  },
  xiaomi4pro: {
    brand: 'XIAOMI', name: 'Xiaomi Electric Scooter 4 Pro', display: 'xiaomi', top: 25, dual: false,
    look: { body: 0x232427, accent: 0xd62828, stem: 0x232427, wheel: 0.127, tire: 0.06, deck: 0.17, column: 0.025, slim: true },
  },
};
