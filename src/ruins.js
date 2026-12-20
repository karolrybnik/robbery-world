// Zburzone miasto po bardzo mocnej bombie: dokąd doszła fala i kiedy wszystko samo się odbudowuje. Rysowanie: cityShader.js.
import { city } from './cityShader.js';

export const RUIN = { height: 0.12, stay: 45, rebuild: 8, fall: 2.5 }; // ile zostaje z wysokości domu; po ilu sekundach i jak długo się odbudowuje; ile sekund pada dom

export function createRuins() {
  const { ruinAt: at, ruinLow: low } = city;
  let wave = null; // { speed, reach }
  let since = 0; // sekundy od ostatniej mocnej bomby
  return {
    // Fala rusza ze środka. Gdy miasto już leży, następna bomba tylko odkłada odbudowę.
    start({ x, z }, speed, reach) {
      if (!low.value) at.value.set(x, z, 0, speed * RUIN.fall);
      wave = { speed, reach };
      since = 0;
    },
    repair() { since = Math.max(since, RUIN.stay + RUIN.rebuild * 0.6); }, // miasto wstaje w kilka sekund
    get strength() { return low.value; }, // 1 = miasto leży, 0 = całe
    // Czy w tym miejscu domy już leżą.
    fallenAt: ({ x, z }) => low.value > 0.5 && at.value.z - Math.hypot(x - at.value.x, z - at.value.y) > at.value.w * 0.7,
    step(dt) {
      if (!wave) return;
      since += dt;
      at.value.z = Math.min(wave.reach, at.value.z + wave.speed * dt);
      low.value = Math.max(0, Math.min(1, 1 - (since - RUIN.stay) / RUIN.rebuild));
      if (!low.value) wave = null;
    },
  };
}
