// Ustawienia bomby z NUKE ALL: moc i ilość. Bez grafiki.
export const NUKE = { drop: 3, wave: 95, reach: 600, lasts: 30, gap: 0.7 }; // drop = tyle sekund spada, wave = prędkość fali (m/s), reach = jak daleko dobiega (m), gap = co tyle sekund spada następna
export const LIMITS = { power: 9999999, count: 100 };
export const TOGETHER = 24; // najwięcej grzybów naraz, więcej zacinałoby grę. Przy większej liczbie bomb grzyby znikają szybciej
export const USUAL = { power: 5, count: 1 }; // przy mocy 5 wybuch ma rozmiar 1

const whole = (value, most, usual) => (Number.isFinite(value) ? Math.max(1, Math.min(most, Math.round(value))) : usual);

// Poprawne ustawienia z czegokolwiek, co przyszło (np. z internetu).
export const cleanNuke = (raw) => ({
  power: whole(raw?.power, LIMITS.power, USUAL.power),
  count: whole(raw?.count, LIMITS.count, USUAL.count),
});

// Ile razy większy jest grzyb i zasięg niż przy mocy 5: moc 100 = ponad 4 razy, moc 9999999 = 18 razy (fala obejmuje całe miasto).
// Powyżej 100 rośnie wolniej, bo inaczej grzyb byłby większy niż Polska i nic by nie było widać.
export const nukeSize = (power) => Math.sqrt(Math.min(power, 100) / USUAL.power) * (1 + 0.6 * Math.max(0, Math.log10(power / 100)));
// 0..1: jak bardzo to katastrofa. Od mocy 1000 fala burzy miasto i wyrzuca wszystkich w powietrze.
export const nukeDoom = (power) => (power < 1000 ? 0 : Math.min(1, Math.log10(power / 100) / 5));
// Ile sekund żyje jeden grzyb, gdy spada tyle bomb.
export const nukeLasts = (count) => Math.min(NUKE.lasts, TOGETHER * NUKE.gap - NUKE.drop + (count <= 20 ? NUKE.lasts : 0));
// Ile razy dalej wybucha i szybciej biegnie fala. Mniej niż rozmiar, żeby duża bomba naprawdę wyglądała na większą.
export const nukeSpread = (power) => nukeSize(power) ** 0.6;
