// Misje gra się po kolei: następna otwiera się dopiero po ukończeniu poprzedniej. Bez grafiki.

// Kolejność misji (tak jak w zakładce Misje): 1. Spotkanie z Lucią, 2. Napad na kantor.
export const MISSION_IDS = ['lucia', 'kantor', 'weapon'];

// ids = misje w kolejności, completed = zbiór ukończonych.
export function isUnlocked(ids, completed, id) {
  const i = ids.indexOf(id);
  return i === 0 || completed.has(ids[i - 1]);
}

// Co pokazać na karcie misji: 'locked', 'playing', 'done' albo 'off' (gotowa do zagrania).
export function missionStatus(ids, completed, id, playing) {
  if (playing) return 'playing';
  if (!isUnlocked(ids, completed, id)) return 'locked';
  return completed.has(id) ? 'done' : 'off';
}
