// Dźwięki kolei bez plików: toczenie, stukot kół na złączach, syrena przed przejazdem i dzwonek rogatek.
const HEARD = 220; // metry
const JOINT = 25; // co tyle metrów koła stukają na złączu szyn
const HORN = [40, 130]; // syrena, gdy do przejazdu jest tyle metrów

// Dwa niskie tony razem, jak w elektrowozie.
export function horn(data, rate) {
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const loud = Math.min(1, t * 18) * Math.min(1, (data.length / rate - t) * 6);
    let sum = 0;
    for (const f of [311, 370]) for (let k = 1; k < 6; k++) sum += Math.sin(2 * Math.PI * f * k * t + k) / k ** 1.1;
    data[i] = Math.tanh(sum * 0.5) * loud * 0.7;
  }
}
export function clack(data, rate) {
  let low = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    low += (Math.random() * 2 - 1 - low) * 0.2;
    data[i] = (low * 1.6 + Math.sin(2 * Math.PI * 105 * t) * 0.6) * Math.exp(-t * 32);
  }
}
export function bell(data, rate) {
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    data[i] = (Math.sin(2 * Math.PI * 1480 * t) * 0.5 + Math.sin(2 * Math.PI * 2210 * t) * 0.25) * Math.exp(-t * 9);
  }
}

export function createTrainSound(audio) {
  const [rolling, hum] = [audio.noise('lowpass', 260), audio.noise('bandpass', 520)];
  const said = new Map(); // pociąg → przy którym przejeździe już trąbił
  let [ways, ring] = [0, 0];
  return {
    // moving = [{ train, cars }], gates = przejazdy z timetable.js
    update(moving, player, gates) {
      let near = null;
      for (const { train, cars } of moving) for (const car of cars) {
        const far = Math.hypot(car.x - player.x, car.z - player.z);
        if (!car.hidden && (!near || far < near.far)) near = { train, far, front: cars[0] };
      }
      const loud = near && near.far < HEARD ? (1 - near.far / HEARD) ** 2 * Math.min(1, near.train.speed / 14) : 0;
      rolling.setVolume(loud * 0.9);
      hum.setVolume(loud * 0.22);
      if (loud > 0.02 && Math.floor(near.train.s / JOINT) !== ways) {
        ways = Math.floor(near.train.s / JOINT);
        audio.play('clack', loud * 0.7, 0.9);
        setTimeout(() => audio.play('clack', loud * 0.55, 1), 2500 / Math.max(4, near.train.speed));
      }
      const close = gates.map((gate, i) => ({ gate, i, far: Math.hypot(gate.x - player.x, gate.z - player.z) })).filter(({ gate, far }) => gate.closed && far < 350);
      if (near && near.train.speed > 4) for (const { gate, i } of close) {
        const room = Math.hypot(gate.x - near.front.x, gate.z - near.front.z);
        if (room < HORN[0] || room > HORN[1] || said.get(near.train.id) === i) continue;
        said.set(near.train.id, i);
        audio.play('horn', 0.55 * Math.max(0.15, 1 - near.far / 400));
      }
      const second = Math.floor(performance.now() / 450);
      const nearest = Math.min(...close.map(({ far }) => far));
      if (second !== ring && nearest < 70) audio.play('bell', 0.3 * (1 - nearest / 70));
      ring = second;
    },
  };
}
