// Prawdziwe hulajnogi w Escooter Life: marka, model, prędkość podawana przez producenta (oprócz Thundera 3) i wygląd (spisany ze zdjęć).
// top = najwyższa prędkość na liczniku (km/h). dual: true = dwa silniki, czyli M zmienia Single/Dual.
// display = wygląd licznika (scooterDisplays.js).
// look: body = kolor ramy, accent = kolor dodatków, stem = kolor kolumny, wheel = promień koła (m), tire = szerokość opony,
// deck = szerokość podestu, column = grubość kolumny, light = kolor światełek pod podestem.
// ecross: true = motocykl crossowy, a nie hulajnoga (ecrossFrame.js). Jego look: stem = widelec, seat = siedzenie, fender = błotniki, rims = felgi,
// wheel/rear = promień przedniego i tylnego koła, base = koła od środka, seatY/barY = wysokość siedzenia i kierownicy. eye = wysokość oczu.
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

  // Druga dostawa: 30 modeli. Prędkości podają producenci i sklepy, a kolory i kształty są uproszczone (bez zdjęć).
  xlimited: {
    brand: 'DUALTRON', name: 'Dualtron X Limited', display: 'ey4', top: 101, dual: true,
    look: { body: 0x101114, accent: 0xb91c1c, stem: 0x101114, wheel: 0.165, tire: 0.12, deck: 0.3, column: 0.04, rails: true, light: 0xef4444 },
  },
  stormltd: {
    brand: 'DUALTRON', name: 'Dualtron New Storm Limited', display: 'ey4', top: 100, dual: true,
    look: { body: 0x1b1c20, accent: 0xc9a227, stem: 0x1b1c20, wheel: 0.152, tire: 0.115, deck: 0.29, column: 0.038, light: 0x22d3ee },
  },
  victorlux: {
    brand: 'DUALTRON', name: 'Dualtron Victor Luxury+', display: 'ey4', top: 80, dual: true,
    look: { body: BLACK, accent: 0x6b7280, stem: BLACK, wheel: 0.13, tire: 0.09, deck: 0.25, column: 0.033, light: 0x22c55e },
  },
  achilleus: {
    brand: 'DUALTRON', name: 'Dualtron Achilleus', display: 'ey4', top: 72, dual: true,
    look: { body: 0x26282c, accent: 0xd4af37, stem: 0x26282c, wheel: 0.14, tire: 0.1, deck: 0.26, column: 0.034, light: 0x3b82f6 },
  },
  togo: {
    brand: 'DUALTRON', name: 'Dualtron Togo', display: 'dualtron', top: 40, dual: false,
    look: { body: 0x2b2d31, accent: 0xef4444, stem: 0x2b2d31, wheel: 0.115, tire: 0.065, deck: 0.18, column: 0.027, slim: true },
  },
  mantisgt: {
    brand: 'KAABO', name: 'Kaabo Mantis King GT', display: 'kaabotft', top: 70, dual: true,
    look: { body: BLACK, accent: 0x84cc16, stem: BLACK, wheel: 0.13, tire: 0.09, deck: 0.24, column: 0.031, light: 0x84cc16 },
  },
  mantisx: {
    brand: 'KAABO', name: 'Kaabo Mantis X Plus', display: 'kaabotft', top: 50, dual: true,
    look: { body: BLACK, accent: 0x2563eb, stem: BLACK, wheel: 0.127, tire: 0.08, deck: 0.22, column: 0.029 },
  },
  wolfx: {
    brand: 'KAABO', name: 'Kaabo Wolf Warrior X Pro', display: 'kaabo', top: 70, dual: true,
    look: { body: 0x18181a, accent: 0xdc2626, stem: 0x18181a, wheel: 0.13, tire: 0.095, deck: 0.25, column: 0.022, twin: true },
  },
  g4: {
    brand: 'KUKIRIN', name: 'KuKirin G4', display: 'kukirin', top: 70, dual: false,
    look: { body: BLACK, accent: 0xf07a1a, stem: 0x2b2d31, wheel: 0.14, tire: 0.095, deck: 0.25, column: 0.034 },
  },
  g3: {
    brand: 'KUKIRIN', name: 'KuKirin G3', display: 'kukirin', top: 50, dual: false,
    look: { body: BLACK, accent: 0xf07a1a, stem: BLACK, wheel: 0.13, tire: 0.085, deck: 0.23, column: 0.029 },
  },
  g2pro: {
    brand: 'KUKIRIN', name: 'KuKirin G2 Pro', display: 'kukirin', top: 45, dual: false,
    look: { body: BLACK, accent: 0x9ca3af, stem: 0xf07a1a, wheel: 0.115, tire: 0.08, deck: 0.2, column: 0.027 },
  },
  s1max: {
    brand: 'KUKIRIN', name: 'KuKirin S1 Max', display: 'kukirin', top: 25, dual: false,
    look: { body: BLACK, accent: 0xf07a1a, stem: BLACK, wheel: 0.1, tire: 0.05, deck: 0.15, column: 0.022, slim: true },
  },
  vsett9: {
    brand: 'VSETT', name: 'VSETT 9+', display: 'vsett', top: 53, dual: true,
    look: { body: 0x2f6f5e, accent: 0x2f6f5e, stem: BLACK, wheel: 0.108, tire: 0.08, deck: 0.22, column: 0.029 },
  },
  vsett8: {
    brand: 'VSETT', name: 'VSETT 8', display: 'vsett', top: 40, dual: false,
    look: { body: 0x8b1e1e, accent: 0x8b1e1e, stem: BLACK, wheel: 0.1, tire: 0.07, deck: 0.19, column: 0.027 },
  },
  climber: {
    brand: 'INMOTION', name: 'InMotion Climber', display: 'inmotionpanel', top: 38, dual: true,
    look: { body: BLACK, accent: 0xff7a1a, stem: BLACK, wheel: 0.127, tire: 0.065, deck: 0.18, column: 0.027, slim: true },
  },
  s1: {
    brand: 'INMOTION', name: 'InMotion S1', display: 'inmotionpanel', top: 30, dual: false,
    look: { body: 0x2a2c30, accent: 0xfacc15, stem: 0x2a2c30, wheel: 0.127, tire: 0.07, deck: 0.2, column: 0.03, slim: true },
  },
  gt3pro: {
    brand: 'SEGWAY', name: 'Segway GT3 Pro', display: 'segwaygt', top: 80, dual: true,
    look: { body: 0x1f2125, accent: 0xf97316, stem: 0x1f2125, wheel: 0.14, tire: 0.1, deck: 0.27, column: 0.036, rails: true },
  },
  gt2: {
    brand: 'SEGWAY', name: 'Segway SuperScooter GT2', display: 'segwaygt', top: 70, dual: true,
    look: { body: 0x24262b, accent: 0xe11d48, stem: 0x24262b, wheel: 0.14, tire: 0.095, deck: 0.26, column: 0.036, rails: true, light: 0xe11d48 },
  },
  gt1: {
    brand: 'SEGWAY', name: 'Segway SuperScooter GT1', display: 'segwaygt', top: 60, dual: false,
    look: { body: 0x3a3d42, accent: 0xf5c518, stem: 0x3a3d42, wheel: 0.14, tire: 0.095, deck: 0.26, column: 0.036, rails: true },
  },
  zt3pro: {
    brand: 'SEGWAY', name: 'Segway ZT3 Pro', display: 'segway', top: 40, dual: false,
    look: { body: 0x2d3036, accent: 0xf5c518, stem: 0x2d3036, wheel: 0.14, tire: 0.08, deck: 0.21, column: 0.03 },
  },
  supreme: {
    brand: 'TEVERUN', name: 'Teverun Fighter Supreme 7260R', display: 'teverun', top: 120, dual: true,
    look: { body: 0x121316, accent: 0x3f6212, stem: 0x121316, wheel: 0.165, tire: 0.12, deck: 0.29, column: 0.04, light: 0xa3e635 },
  },
  apollopro: {
    brand: 'APOLLO', name: 'Apollo Pro', display: 'apollo', top: 70, dual: true,
    look: { body: 0x2b2e35, accent: 0xf97316, stem: 0x2b2e35, wheel: 0.152, tire: 0.085, deck: 0.23, column: 0.036, light: 0xf8fafc },
  },
  phantom: {
    brand: 'APOLLO', name: 'Apollo Phantom V3', display: 'apollo', top: 66, dual: true,
    look: { body: 0x1c1d21, accent: 0xea580c, stem: 0x1c1d21, wheel: 0.127, tire: 0.085, deck: 0.23, column: 0.033 },
  },
  apollogo: {
    brand: 'APOLLO', name: 'Apollo Go', display: 'apollopanel', top: 44, dual: true,
    look: { body: 0x33363d, accent: 0xf97316, stem: 0x33363d, wheel: 0.115, tire: 0.065, deck: 0.18, column: 0.029, slim: true },
  },
  motusgt: {
    brand: 'MOTUS', name: 'Motus PRO 10 GT', display: 'motus', top: 74, dual: true,
    look: { body: BLACK, accent: 0xdc2626, stem: BLACK, wheel: 0.13, tire: 0.09, deck: 0.24, column: 0.031, light: 0xef4444 },
  },
  scooty10: {
    brand: 'MOTUS', name: 'Motus Scooty 10', display: 'motuspanel', top: 20, dual: false,
    look: { body: 0x232427, accent: 0x22c55e, stem: 0x232427, wheel: 0.127, tire: 0.06, deck: 0.17, column: 0.025, slim: true },
  },
  s10s: {
    brand: 'JOYOR', name: 'Joyor S10-S', display: 'joyor', top: 65, dual: true,
    look: { body: BLACK, accent: 0x9ca3af, stem: BLACK, wheel: 0.13, tire: 0.085, deck: 0.22, column: 0.029 },
  },
  kqi3max: {
    brand: 'NIU', name: 'NIU KQi3 Max', display: 'niu', top: 35, dual: false,
    look: { body: 0x202226, accent: 0xe11d24, stem: 0x202226, wheel: 0.12, tire: 0.065, deck: 0.18, column: 0.028, slim: true },
  },
  eaglepro: {
    brand: 'VARLA', name: 'Varla Eagle One Pro', display: 'varla', top: 65, dual: true,
    look: { body: BLACK, accent: 0xdc2626, stem: 0xdc2626, wheel: 0.14, tire: 0.1, deck: 0.26, column: 0.033 },
  },
  unagi: {
    brand: 'UNAGI', name: 'Unagi Model One Voyager', display: 'unagi', top: 32, dual: true,
    look: { body: 0xf1f5f9, accent: 0x94a3b8, stem: 0xf1f5f9, wheel: 0.095, tire: 0.045, deck: 0.15, column: 0.023, slim: true },
  },

  // E-crossy. Prędkości, koła i kolory: strony producentów, electrek.co i zdjęcia.
  lightbeex: {
    brand: 'SUR-RON', name: 'Sur-Ron Light Bee X', display: 'surron', top: 75, dual: false, ecross: true, eye: 1.52,
    look: { body: 0xa9adb2, accent: 0x76c81e, stem: BLACK, seat: BLACK, fender: BLACK, rims: BLACK, wheel: 0.31, rear: 0.3, tire: 0.075, base: 0.63, seatY: 0.83, barY: 1.08 },
  },
  x1: {
    brand: 'KUKIRIN', name: 'KuKirin X1', display: 'kukirin', top: 50, dual: false, ecross: true, eye: 1.42,
    look: { body: 0xc4c8cd, accent: 0xf07a1a, stem: BLACK, seat: BLACK, fender: 0x9aa0a8, rims: BLACK, wheel: 0.245, rear: 0.225, tire: 0.072, base: 0.54, seatY: 0.72, barY: 0.98 },
  },
  in10: {
    brand: 'YOZMA', name: 'Yozma IN10', display: 'yozma', top: 64, dual: false, ecross: true, eye: 1.45,
    look: { body: 0x3a3c40, accent: 0xd3202f, stem: BLACK, seat: 0xd3202f, fender: 0xd3202f, rims: BLACK, wheel: 0.25, rear: 0.235, tire: 0.08, base: 0.56, seatY: 0.76, barY: 1.02 },
  },
};
