// Headless damage checks: node --import tsx scripts/damage-test.ts
// Normal flying must not break anything; abuse (flaps beyond Vfe, dives beyond Vne, over-g,
// full rudder above Va, gear beyond Vle) must, in a sensible order and time.
import * as THREE from 'three';
import { Aircraft, Env, Controls, AircraftParams } from '../src/sim/fdm';
import { P2002 } from '../src/sim/p2002';
import { P2006T } from '../src/sim/p2006t';

const STEP = 1 / 240;
const clamp = THREE.MathUtils.clamp;
const env: Env = { heightAt: () => 400, surfaceAt: () => 400, hitsBuilding: () => false, wind: new THREE.Vector3() };
const ctl = (o: Partial<Controls> = {}): Controls => ({ elevator: 0, aileron: 0, rudder: 0, throttle: 0, brakeL: 0, brakeR: 0, parking: false, flaps: 0, trim: 0, ...o });
const pitchDeg = (a: Aircraft) => a.euler().x * 57.3;
const bankDeg = (a: Aircraft) => -a.euler().z * 57.3;
const levelWings = (a: Aircraft) => clamp(-bankDeg(a) * 0.05 + a.omega.z * 0.5, -1, 1);
let fails = 0;
const check = (ok: boolean, msg: string) => { console.log(`${ok ? '  ok ' : '  FAIL'} ${msg}`); if (!ok) fails++; };

/** Airborne at `kt` knots IAS, level, 1500 m above the ground. */
function airborne(T: AircraftParams, kt: number) {
  const a = new Aircraft(T); a.place(0, 0, 0, env);
  a.pos.y = 1900; a.vel.set(0, 0, -kt / 1.944 / Math.sqrt(Math.pow(1 - 2.256e-5 * 1900, 4.256))); // IAS -> TAS
  a.running = true; a.rpm = 5000; a.onGround = false;
  if (T.retractable) a.gearPos = 0;
  return a;
}
/** Fly for `secs` with a pitch-attitude autopilot; returns the damage events with their time. */
function fly(a: Aircraft, c: Controls, secs: number, pitchCmd: (t: number) => number | null, extra?: (t: number) => void) {
  const ev: string[] = [];
  let maxKt = 0, maxG = 0, minG = 9, maxBank = 0;
  for (let t = 0; t < secs; t += STEP) {
    const p = pitchCmd(t);
    if (p !== null) c.elevator = clamp((p - pitchDeg(a)) * 0.06 - a.omega.x * 0.8 + 0.05, -1, 1);
    c.aileron = levelWings(a);
    extra?.(t);
    a.step(STEP, c, env);
    for (const e of a.dmg.drain()) ev.push(`t=${t.toFixed(1)}s ${Math.round(a.ias * 1.944)}kt: ${e.text}`);
    if (!a.crashed) { maxKt = Math.max(maxKt, a.ias * 1.944); maxG = Math.max(maxG, a.dmg.g); minG = Math.min(minG, a.dmg.g); maxBank = Math.max(maxBank, Math.abs(bankDeg(a))); }
    if (a.crashed && !a.falling) break;
  }
  ev.forEach((e) => console.log('    ' + e));
  console.log(`    max ${maxKt.toFixed(0)} kt, g ${minG.toFixed(1)}..${maxG.toFixed(1)}, max bank ${maxBank.toFixed(0)}°${a.crashed ? `, crashed: ${a.crashed}` : ''}`);
  return { ev, maxKt, maxG, minG };
}

for (const T of [P2002, P2006T]) {
  const sp = T.speeds, gearDown = T.retractable ? false : undefined;
  console.log(`\n=== ${T.name} (Vfe ${sp.vfe} / T/O ${sp.vfeTo}, Vne ${sp.vne}, Va ${T.limits?.va}, limits ${T.limits?.n})`);

  console.log('- cruise at full power, 60 s');
  let a = airborne(T, sp.vno - 10);
  fly(a, ctl({ throttle: 1, gearDown }), 60, () => 0);
  check(!a.dmg.any, 'no damage in full-power cruise');

  console.log('- 60° bank turn at cruise speed (2 g), 20 s');
  a = airborne(T, sp.vno - 15);
  { const c = ctl({ throttle: 1, gearDown });
    const r = fly(a, c, 20, () => null, () => { c.aileron = clamp((60 - bankDeg(a)) * 0.05 + a.omega.z * 0.5, -1, 1); c.elevator = clamp(-a.vs * 0.3 + 0.1, -1, 1); });
    check(!a.dmg.any && r.maxG > 1.6, `steep turn ok (max ${r.maxG.toFixed(1)} g, no damage)`); }

  const vfeTo = sp.vfeTo ?? sp.vfe;
  console.log('- T/O flaps between the full-flap and the T/O Vfe, 30 s (allowed)');
  a = airborne(T, (sp.vfe + vfeTo) / 2);
  fly(a, ctl({ throttle: 0.6, flaps: 1, gearDown }), 30, () => clamp(-a.vs * 1.5 + (1900 - a.pos.y) * 0.3, -10, 10));
  check(!a.dmg.any, `no damage with T/O flaps at ${Math.round((sp.vfe + vfeTo) / 2)} kt`);

  console.log('- forgot T/O flaps: full-power descent at -12°');
  a = airborne(T, vfeTo - 5);
  let r = fly(a, ctl({ throttle: 1, flaps: 1, gearDown }), 40, () => -12);
  check(a.dmg.flap.some((f) => f !== 'ok'), `flaps damaged: ${a.dmg.flap.join(' / ')}`);

  console.log('- full flaps selected at Vfe + 25 kt, shallow descent');
  a = airborne(T, sp.vfe + 25);
  r = fly(a, ctl({ throttle: 1, flaps: 2, gearDown }), 20, () => -5);
  check(a.dmg.flap.some((f) => f === 'gone'), `flaps torn off: ${a.dmg.flap.join(' / ')}`);

  console.log('- flaps T/O at T/O Vfe + 3 kt, 15 s (small exceedance tolerated)');
  a = airborne(T, vfeTo + 3);
  fly(a, ctl({ throttle: 0.6, flaps: 1, gearDown }), 15, () => 0);
  check(a.dmg.flap.every((f) => f === 'ok'), 'no flap damage just above Vfe');

  console.log('- full flaps at Vfe - 5 kt, 15 s');
  a = airborne(T, sp.vfe - 5);
  fly(a, ctl({ throttle: 0.4, flaps: 2, gearDown }), 15, () => 0);
  check(a.dmg.flap.every((f) => f === 'ok'), 'no flap damage below Vfe');

  const nF = T.limits?.nFlaps;
  if (nF) {
    console.log(`- 45° turn with full flaps (1.4 g, limit ${nF[0]} g)`);
    a = airborne(T, sp.vfe - 8);
    { const c = ctl({ throttle: 1, flaps: 2, gearDown });
      const r = fly(a, c, 20, () => null, () => { c.aileron = clamp((45 - bankDeg(a)) * 0.05 + a.omega.z * 0.5, -1, 1); c.elevator = clamp(-a.vs * 0.3 + 0.1, -1, 1); });
      check(!a.dmg.any, `no damage (max ${r.maxG.toFixed(1)} g)`); }
    console.log('- hard pull with T/O flaps below the T/O Vfe (beyond the flaps-out g limit)');
    a = airborne(T, vfeTo - 8);
    { const c = ctl({ throttle: 1, flaps: 1, gearDown });
      const r = fly(a, c, 4, () => null, () => { c.elevator = a.dmg.flap.some((f) => f !== 'ok') ? 0 : 1; });
      check(a.dmg.flap.some((f) => f !== 'ok') && a.dmg.bent === 0, `flaps damaged, wings fine (max ${r.maxG.toFixed(1)} g): ${a.dmg.summary().join(', ')}`); }
  }

  console.log('- full power dive at -25° pitch (beyond Vne)');
  a = airborne(T, sp.vno);
  r = fly(a, ctl({ throttle: 1, gearDown }), 90, () => -25);
  check(r.ev.length >= 1, 'flutter took parts off');
  if (a.crashed?.includes('breakup')) check(!a.falling && a.pos.y < 401.5, `wreck fell to the ground (y ${a.pos.y.toFixed(1)})`);

  console.log('- dive to Vne - 5 kt and pull out gently');
  a = airborne(T, sp.vno);
  r = fly(a, ctl({ throttle: 0.6, gearDown }), 40, (t) => (a.ias * 1.944 > sp.vne - 12 || t > 12 ? 5 : -20));
  check(!a.dmg.any, `no damage up to ${r.maxKt.toFixed(0)} kt`);

  console.log('- full back stick at Vno (above Va)');
  a = airborne(T, sp.vno + 5);
  r = fly(a, Object.assign(ctl({ throttle: 1, gearDown }), { elevator: 1 }), 3, () => null);
  check(a.dmg.bent > 0 && !a.crashed, `over-g bends the wings at ${r.maxG.toFixed(1)} g: ${a.dmg.summary().join(', ')}`);

  console.log('- full back stick at Vne - 10 kt (way above Va)');
  a = airborne(T, sp.vne - 10);
  r = fly(a, Object.assign(ctl({ throttle: 1, gearDown }), { elevator: 1 }), 3, () => null);
  check(!!a.crashed?.includes('wings failed') || a.dmg.bent > 0.3, `badly bent or failed (${r.maxG.toFixed(1)} g): ${a.crashed ?? a.dmg.summary().join(', ')}`);

  console.log('- full back stick at Va - 15 kt (stalls before the limit)');
  a = airborne(T, (T.limits?.va ?? 100) - 15);
  r = fly(a, Object.assign(ctl({ throttle: 0.5, gearDown }), { elevator: 1 }), 3, () => null);
  check(!a.dmg.any, `no damage below Va (max ${r.maxG.toFixed(1)} g)`);

  console.log('- full rudder held in cruise (just above Va): tolerated for 10 s');
  a = airborne(T, sp.vno);
  { const c = ctl({ throttle: 0.75, gearDown, rudder: 1 }); fly(a, c, 10, () => 0, () => { c.rudder = 1; }); }
  check(!a.dmg.gone.has('rudder'), 'rudder survives full deflection just above Va');
  console.log('- full rudder in a dive at Vne - 5 kt');
  a = airborne(T, sp.vne - 5);
  { const c = ctl({ throttle: 1, gearDown, rudder: 1 }); fly(a, c, 10, () => -12, () => { c.rudder = 1; }); }
  check(a.dmg.gone.has('rudder'), 'rudder torn off by full rudder above Va');

  if (T.limits?.vle) {
    console.log('- gear down at full power (beyond Vle)');
    a = airborne(T, T.limits.vle);
    fly(a, ctl({ throttle: 1, gearDown: true }), 40, () => -20);
    check(a.dmg.gearJammed && a.gearPos === 1, 'gear doors torn off, gear jammed down');
  }
}
console.log(fails ? `\n${fails} FAILED` : '\nall ok');
process.exit(fails ? 1 : 0);
