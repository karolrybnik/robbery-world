// Które postacie z paczki Quaternius "Ultimate Animated Character Pack" (assets/people) grają kogo.
// Nazwa = plik <nazwa>.fbx. Same liczby i napisy, bez grafiki.
export const LOOKS = {
  calm: [
    'Casual_Female', 'Casual3_Female',
    'OldClassy_Male', 'OldClassy_Female', 'Worker_Male',
  ],
  aggressive: ['Casual_Bald', 'Casual3_Male'], // dostają czerwone koszulki (przed nimi ostrzega gra)
  police: ['BlueSoldier_Male', 'BlueSoldier_Female'], // granatowe mundury z kaskiem
  guard: ['Suit_Male', 'Suit_Female'], // ochrona kasyna w garniturach
  brother: ['Casual2_Male'], // brat z intro (zawsze ten sam, nikt inny tak nie wygląda)
  lucia: ['Casual2_Female'], // Lucia, dziewczyna bohatera (misja 1); nikt inny tak nie wygląda
  franklin: ['Casual_Male'], // Franklin, kolega na napady (telefon); w zielonej koszulce
};
export const SWAT_LOOK = 'BlueSoldier_Male'; // SWAT: model policjanta z hełmem, przemalowany na czarno
// Przechodnie z Blendera (assets/people/rybnik/<name>.glb, tylko w nowej grafice). pace = jak szybko chodzą na tle innych.
export const STREET_PEOPLE = [
  ['anna'], ['jan'], ['zofia', .68], ['adam'], ['ola'], ['stefan'], ['ewa'], ['minh'], ['henryk', .7],
  ['kasia'], ['kuba'], ['grace'], ['marek'], ['piotr'],
  ['magda'], ['dawid'], ['maja', .74], ['tadeusz', .75], ['samuel'], ['halina', .7], ['bartek'], ['olek', .76],
].map(([name, pace = .92]) => ({ name, pace }));
export const RESCUERS = ['strazak', 'ratownik', 'ratowniczka']; // załoga straży i karetki (rescueFlow.js), nie chodzą po ulicy
export const streetPace = (index) => STREET_PEOPLE[index % STREET_PEOPLE.length].pace;
export const ALL_LOOKS = [...new Set(Object.values(LOOKS).flat())];

export const AGGRESSIVE_SHIRT = 0xb91c1c;
export const FRANKLIN_SHIRT = 0x15803d;
export const SKIN_TONES = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];

// Nasze nazwy ruchów → nazwy animacji w plikach.
export const ANIMATIONS = { idle: 'Idle', walk: 'Walk', punch: 'Punch', shoot: 'Shoot_OneHanded' };

export const MODEL_HEIGHT = 325; // tak wysokie (w centymetrach) są postacie w paczce
export const PERSON_HEIGHT = 1.85; // tak wysocy (w metrach) są ludzie w naszej grze

export function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

export function lookFor(kind, rng) {
  return pick(LOOKS[kind] ?? LOOKS.calm, rng);
}

// Który ruch pokazać: celowanie, cios, chód, postawa z przystanku (pose, waiters.js) albo stanie. attackCooldown = przerwa między ciosami.
export function motionOf(npc, attackCooldown) {
  if (npc.bike) return 'bike'; // rowerzysta trzyma kierownicę, nawet gdy się przewróci
  if (npc.mode === 'down') return 'idle';
  if (npc.aiming) return 'shoot';
  if (npc.cooldown > attackCooldown - 0.5) return 'punch';
  if (npc.pose === 'carry') return 'carry'; // niesie nosze
  return npc.moving ? 'walk' : npc.pose ?? 'idle';
}
