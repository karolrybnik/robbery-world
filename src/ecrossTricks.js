// Tricki tylko na e-crossie: podskakiwanie na siedzeniu, bez rąk, stanie na siedzeniu, 12 o'clock i bunny hop.
// Same liczby, bez grafiki. Wheelie, stoppie i upadki są w scooterTricks.js.

export const BOUNCE = {
  rate: 1.9, // tyle podskoków na sekundę
  height: 0.17, // tak wysoko odrywamy się od siedzenia (metry)
  kick: 1.1, // tak mocno podskoki bujają kołem w czasie wheelie
  minSpeed: 1, // m/s: na postoju nie podskakujemy
};
export const STAND = { height: 0.5, forward: 0.1 }; // o tyle wyżej i bliżej kierownicy są oczy, gdy stoimy na siedzeniu
export const HARDER = { stand: 0.3, noHands: 0.5 }; // o tyle trudniej utrzymać równowagę (0.5 = o połowę)
export const CLOCK = {
  tilt: 1.38, // prawie pion
  fall: 1.7, // wyżej = upadek
  down: 0.45, // tu wraca koło po puszczeniu klawisza
  pull: 5,
  damping: 2.4,
  scrape: 1.28, // od tego przechylenia błotnik trze o asfalt i lecą iskry
};
export const HOP = { speed: 3.3, bounced: 4.7, gravity: 9.8, minSpeed: 2 }; // speed = siła odbicia (m/s), bounced = z podskakiwania

export const noEcrossTrick = () => ({ bounce: 0, beat: 0, noHands: 0, stand: 0, clock: 0, clockHeld: false, hop: 0, hopSpeed: 0, highHop: false, hopReady: true, jump: false, climb: 0 }); // jump, climb = skok z górki (hillJump.js)

// Które klawisze robią które tricki. Noga za ramę jest tylko na hulajnodze, reszta oprócz podskoku (spacja) tylko na e-crossie.
export function trickKeys({ ecross }, keys) {
  if (!ecross) return { leg: keys.leg, hop: keys.jump };
  return { bounce: keys.leg, noHands: keys.noHands, stand: keys.stand, clock: keys.clock, hop: keys.jump };
}

// Granice wheelie (WHEELIE). 12 o'clock przesuwa je w górę.
export function limitsOf(s, wheelie) {
  const up = (normal, clock) => normal + (clock - normal) * s.clock;
  return { low: wheelie.low, high: up(wheelie.high, CLOCK.fall - 0.12), fall: up(wheelie.fall, CLOCK.fall) };
}

// Dodatkowa siła, która przechyla motocykl w czasie wheelie (dodatnia = przód w górę).
export function ecrossForce(s, wheelie) {
  const harder = s.stand * HARDER.stand + s.noHands * HARDER.noHands;
  let force = wheelie.pull * harder * (s.tilt - wheelie.balance);
  force += s.bounce * BOUNCE.kick * Math.sin(2 * Math.PI * BOUNCE.rate * s.beat);
  if (s.clock > 0) {
    const target = s.clockHeld ? CLOCK.tilt : CLOCK.down;
    force -= wheelie.pull * (1 + harder) * (s.tilt - wheelie.balance); // w pionie nie działa zwykła równowaga
    force += CLOCK.pull * (target - s.tilt) - CLOCK.damping * s.tiltSpeed;
  }
  return force;
}

const toward = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));

// Jedna klatka. keys = trickKeys(...), na hulajnodze wszystko zostaje na zero.
export function stepEcross(s, keys, dt) {
  const wheelie = s.trick === 'wheelie';
  const bouncing = keys.bounce && s.trick !== 'stoppie' && s.hop === 0 && s.speed > BOUNCE.minSpeed;
  const bounce = toward(s.bounce, bouncing ? 1 : 0, 4 * dt);
  const air = s.hop > 0.1; // w powietrzu Q i R działają na wszystkim (airTricks.js)
  const clockHeld = Boolean(wheelie && keys.clock);
  const next = {
    ...s,
    bounce,
    beat: bounce > 0 ? s.beat + dt : 0,
    noHands: toward(s.noHands, (wheelie && keys.noHands) || (air && (keys.airNoHands || keys.airStand)) ? 1 : 0, (air ? 7 : 4) * dt),
    stand: toward(s.stand, (wheelie && keys.stand) || (air && keys.airStand) ? 1 : 0, (air ? 6 : 2.5) * dt),
    clockHeld,
    clock: wheelie ? toward(s.clock, clockHeld ? 1 : 0, (clockHeld ? 3 : 1) * dt) : 0,
    hopReady: s.hopReady || !keys.hop,
  };
  if (s.hop === 0 && keys.hop && s.hopReady && s.trick === 'none' && s.speed > HOP.minSpeed) {
    const highHop = s.bounce > 0.5;
    return { ...next, highHop, hopSpeed: highHop ? HOP.bounced : HOP.speed, hop: 0.001, hopReady: false };
  }
  if (s.hop > 0 && !s.jump) {
    next.hopSpeed = s.hopSpeed - HOP.gravity * dt;
    next.hop = Math.max(0, s.hop + next.hopSpeed * dt);
    if (next.hop === 0) Object.assign(next, { hopSpeed: 0, highHop: false });
  }
  return next;
}

// Ile razy już podskoczyliśmy i jak wysoko nad siedzeniem teraz jesteśmy (metry).
export const bounces = (s) => Math.floor(s.beat * BOUNCE.rate);
export const seatGap = (s) => s.bounce * BOUNCE.height * Math.abs(Math.sin(Math.PI * BOUNCE.rate * s.beat));
export const scraping = (s) => s.trick === 'wheelie' && s.clock > 0.5 && s.tilt > CLOCK.scrape;

// Nazwy tricków, które teraz trwają (do napisu na ekranie).
export function ecrossNames(s) {
  return [
    s.jump && s.hop > 0.25 && (s.hop > 4 ? 'MEGA SKOK' : 'SKOK Z GÓRKI'),
    s.hop > 0 && !s.jump && (s.highHop ? 'WYSOKI BUNNY HOP' : 'BUNNY HOP'),
    s.clock > 0.5 && s.clockHeld && "12 O'CLOCK",
    s.noHands > 0.5 && !(s.hop > 0 && s.stand > 0.5) && 'BEZ RĄK',
    s.stand > 0.5 && (s.hop > 0 ? 'STANIE W POWIETRZU' : 'STANIE NA SIEDZENIU'),
    s.bounce > 0.5 && `PODSKOKI x${bounces(s)}`,
  ].filter(Boolean);
}
