// Światło latarni na ścianach domów i na ziemi: mała mapa okolicy widzianej z góry, która idzie za graczem. Same liczby, bez grafiki.
// Na każdy kwadrat przypadają dwie liczby: ile światła dochodzi i na jakiej wysokości stoi latarnia.
export const LAMPS = { size: 512, step: 3, reach: 15, refresh: 150 };

// Świeci końcówka wysięgnika, 2,5 m od słupka w stronę ulicy. rows = [x, z, kąt] z rybnik-streets.json.
export const lampHeads = (rows) => rows.map(([x, z, a]) => [x + Math.sin(a) * 2.5, z - Math.cos(a) * 2.5]);

// Róg mapy, gdy gracz stoi w center. Zaokrąglony do kratki, żeby światło nie drgało.
export const lampCorner = ({ x, z }) => [x, z].map((v) => (Math.floor(v / LAMPS.step) - LAMPS.size / 2) * LAMPS.step);

// Wypełnia data (size × size × 2). heads = grid albo lista latarni, heightAt = wysokość ziemi, pack = zamiana liczby na zapis karty graficznej.
export function fillLamps(data, [cx, cz], heads, heightAt, pack = (v) => v) {
  const { size, step, reach } = LAMPS;
  data.fill(0);
  const light = new Float32Array(size * size);
  const strongest = new Float32Array(size * size);
  const wide = Math.ceil(reach / step) + 2; // wysokość zapisujemy trochę dalej niż światło, żeby na brzegu nie spadała do zera
  for (const [x, z] of heads) {
    const [i, j] = [Math.floor((x - cx) / step), Math.floor((z - cz) / step)];
    if (i < -wide || j < -wide || i >= size + wide || j >= size + wide) continue;
    const ground = pack(heightAt(x, z));
    for (let b = Math.max(0, j - wide); b <= Math.min(size - 1, j + wide); b++) {
      for (let a = Math.max(0, i - wide); a <= Math.min(size - 1, i + wide); a++) {
        const far = Math.hypot(cx + (a + 0.5) * step - x, cz + (b + 0.5) * step - z);
        const near = 1 / (1 + far);
        const at = b * size + a;
        light[at] += Math.max(0, 1 - far / reach) ** 1.6;
        if (near <= strongest[at]) continue;
        strongest[at] = near;
        data[at * 2 + 1] = ground;
      }
    }
  }
  light.forEach((v, i) => { data[i * 2] = pack(Math.min(1.4, v)); });
}
