// Budzenie się w łóżku: najpierw leżymy i patrzymy w sufit, potem siadamy i wstajemy.
// Same liczby (bez grafiki), dzięki temu łatwo to testować.
export const WAKE = {
  time: 2.4, // tyle sekund trwa wstawanie
  lookUp: 1.3, // jak bardzo patrzymy w górę na początku
  lying: 1.1, // o tyle niżej są oczy, kiedy leżymy
};

// t = ile sekund minęło od obudzenia. Zwraca, gdzie patrzymy i o ile niżej są oczy.
export function wakeUpPose(t) {
  const k = Math.min(1, Math.max(0, t / WAKE.time));
  const smooth = k * k * (3 - 2 * k); // powoli na początku i na końcu
  return { pitch: WAKE.lookUp * (1 - smooth), drop: WAKE.lying * (1 - smooth), done: k >= 1 };
}
