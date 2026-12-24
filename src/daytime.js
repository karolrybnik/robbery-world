// Pory dnia w dokładnej grafice: skąd świeci słońce albo księżyc i jakim światłem. Same liczby, bez grafiki.
// sun = kierunek do słońca, sunLight i skyLight = ile zostaje z dziennej siły światła, haze = kolor dali,
// glow = jasność tego, co odbija się w szybach, lit = jaka część okien świeci, lamps = jak mocno świecą latarnie i reflektory,
// grey = kolor nieba zasłoniętego chmurami. null = bez zmian, jak w dzień.
export const DAYTIMES = [
  { name: 'dzień', sun: [-0.84, 0.78, 0.54], sunColor: null, sunLight: 1, skyColor: null, skyLight: 1, haze: null, glow: [1, 1, 1], dusk: 0, night: 0, lit: 0, lamps: 0, grey: 0x9ca7ae },
  { name: 'zachód', sun: [-0.92, 0.27, 0.3], sunColor: 0xff9c52, sunLight: 0.86, skyColor: 0xb4aecb, skyLight: 0.76, haze: 0xc98f74, glow: [0.95, 0.62, 0.46], dusk: 1, night: 0, lit: 0.22, lamps: 0.35, grey: 0x7d7078 },
  { name: 'noc', sun: [0.52, 0.74, -0.44], sunColor: 0x9ab4f2, sunLight: 0.3, skyColor: 0x7288c6, skyLight: 0.56, haze: 0x0b1226, glow: [0.035, 0.05, 0.1], dusk: 0, night: 1, lit: 0.4, lamps: 1, grey: 0x0b0f1a },
];

// Ulice mokną w kilkanaście sekund, a schną wolniej. wet = 0..1.
export function soak(wet, raining, dt) {
  return raining ? Math.min(1, wet + dt / 14) : Math.max(0, wet - dt / 45);
}

// Wysokość słońca nad horyzontem w stopniach.
export const sunHeight = ({ sun: [x, y, z] }) => (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI;
