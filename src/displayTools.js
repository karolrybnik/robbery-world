// Pomoce do rysowania liczników hulajnóg: cyfry z siedmiu kresek, napisy, łuki i bateria.

// Które kreski świecą w cyfrze: a góra, b prawa górna, c prawa dolna, d dół, e lewa dolna, f lewa górna, g środek.
const SEGMENTS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const LINES = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] };
export const segmentsOf = (digit) => SEGMENTS[digit] ?? '';

// Liczba jak na starym zegarku. x, y = środek napisu, size = wysokość. Kropka zajmuje mało miejsca.
export function digits(ctx, text, x, y, size, color) {
  const width = size * 0.42;
  const step = (char) => (char === '.' ? size * 0.22 : size * 0.68);
  const all = [...String(text)];
  const total = all.reduce((sum, char) => sum + step(char), 0) - size * 0.26;
  let left = x - total / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size * 0.13;
  ctx.lineCap = 'butt';
  for (const char of all) {
    if (char === '.') ctx.fillRect(left - size * 0.1, y + size * 0.4, size * 0.13, size * 0.13);
    for (const name of segmentsOf(char)) {
      const [x1, y1, x2, y2] = LINES[name];
      const [gapX, gapY] = y1 === y2 ? [size * 0.03, 0] : [0, size * 0.03]; // przerwy między kreskami
      ctx.beginPath();
      ctx.moveTo(left + x1 * width + gapX, y + (y1 - 1) * size * 0.45 + gapY);
      ctx.lineTo(left + x2 * width - gapX, y + (y2 - 1) * size * 0.45 - gapY);
      ctx.stroke();
    }
    left += step(char);
  }
  ctx.restore();
}

export function label(ctx, text, x, y, size, color, align = 'center', font = 'Arial, sans-serif') {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${size}px ${font}`;
  ctx.fillText(text, x, y);
}

// Kawałek koła. from i to: 0 = lewo, 0.5 = góra, 1 = prawo.
export function arc(ctx, x, y, r, from, to, width, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * (1 + from), Math.PI * (1 + to));
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function line(ctx, points, width, color) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function fill(ctx, points, color) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.fillStyle = color;
  ctx.fill();
}

// Rząd kresek (bateria albo moc): pierwsze lit świeci, reszta jest ciemna. color = funkcja numeru kreski.
export function cells(ctx, x, y, w, h, count, lit, color, dark = '#1f2937') {
  const step = w / count;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i < lit ? color(i) : dark;
    ctx.fillRect(x + i * step, y, step * 0.78, h);
  }
}
