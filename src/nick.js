// Nick gracza: jakie są dozwolone i kiedy dwa nicki to "ten sam". Używa tego i przeglądarka, i serwer.
export const NICK = { min: 3, max: 14 };

const ALLOWED = /^[a-z0-9ąćęłńóśźż_-]+$/i;
// Kawałki brzydkich słów (po polsku i po angielsku), bez polskich liter. Nowe słowo = nowy wpis.
const RUDE = ['kurw', 'chuj', 'pierdol', 'jeban', 'jebac', 'zjeb', 'pizd', 'cipa', 'kutas', 'dziwk', 'cwel', 'dupa', 'fuck', 'shit', 'bitch', 'nigg', 'porn', 'hitler'];
const LOOKS_LIKE = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z', 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };

export const cleanNick = (nick) => (typeof nick === 'string' ? nick.normalize('NFC').trim() : '');

// "Filip" i "FILIP" to ten sam nick, żeby nikt się nie podszywał.
export const nickKey = (nick) => cleanNick(nick).toLowerCase();

export function isRude(text) {
  const plain = [...text.normalize('NFC').toLowerCase()].map((c) => LOOKS_LIKE[c] ?? c).join('').replace(/[^a-z]/g, '');
  return RUDE.some((word) => plain.includes(word));
}

// Co jest nie tak z nickiem (tekst dla gracza) albo null, gdy jest dobry.
export function nickProblem(raw) {
  const nick = cleanNick(raw);
  if (nick.length < NICK.min) return `Nick musi mieć co najmniej ${NICK.min} znaki.`;
  if (nick.length > NICK.max) return `Nick może mieć najwyżej ${NICK.max} znaków.`;
  if (!ALLOWED.test(nick)) return 'W nicku mogą być tylko litery, cyfry oraz _ i -';
  if (isRude(nick)) return 'Taki nick nie przejdzie. Wymyśl inny.';
  return null;
}
