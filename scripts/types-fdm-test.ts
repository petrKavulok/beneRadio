// Headless flight test of every aircraft type on a flat runway (sea-level-ish, no wind):
// rest attitude, take-off roll / lift-off speed, climb at Vy, full-power level speed, power-off stall.
// node --import tsx scripts/types-fdm-test.ts
import * as THREE from 'three';
import { Aircraft, type Controls, type Env, type AircraftParams } from '../src/sim/fdm';
import { P2002 } from '../src/sim/p2002';
import { P2006T } from '../src/sim/p2006t';
import { C152, C172, P2010, V35, L200 } from '../src/sim/ga-aircraft';

const env: Env = { heightAt: () => 0, surfaceAt: () => 0, hitsBuilding: () => false, wind: new THREE.Vector3() };
const KT = 1.944, FT = 3.281, DT = 1 / 240;
const ctl = (): Controls => ({ elevator: 0, aileron: 0, rudder: 0, throttle: 0, brakeL: 0, brakeR: 0, parking: false, flaps: 0, trim: 0, gearDown: true });
const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v));

function run(A: AircraftParams) {
  const ac = new Aircraft(A);
  ac.place(0, 0, 0, env);
  const c = ctl();
  const step = (n: number, f?: () => void) => { for (let i = 0; i < n; i++) { f?.(); ac.step(DT, c, env); if (ac.crashed) return false; } return true; };
  const pitch = () => THREE.MathUtils.radToDeg(ac.euler().x);
  const bank = () => -THREE.MathUtils.radToDeg(ac.euler().z);
  const vs = () => ac.vel.y * FT * 60;
  // settle on the wheels
  c.parking = true;
  step(240 * 3);
  const rest = { pitch: pitch().toFixed(1), heightAboveGround: (ac.pos.y - A.restHeight).toFixed(2), onGround: ac.onGround };
  // engine on, take-off: flaps T/O, full power, rotate at Vr, hold ~8° pitch
  ac.startEngine(); step(240 * 4); for (const e of ac.eng) { e.running = true; e.starting = 0; }
  c.parking = false; c.flaps = 1; c.throttle = 1;
  const x0 = ac.pos.clone(); let liftoff: { dist: number; kt: number; t: number } | null = null; let t = 0;
  // wings level in the air; heading hold with rudder (omega.y > 0 = yawing left → right rudder)
  const level = () => {
    let err = ac.heading(); if (err > 180) err -= 360;
    c.aileron = ac.onGround ? 0 : clamp(-bank() * 0.05 - err * 0.01);
    c.rudder = clamp(-err * 0.08 + ac.omega.y * 1.5);
  };
  const ok = step(240 * 40, () => {
    t += DT; level();
    const ias = ac.ias * KT;
    c.elevator = ias < A.speeds.vr ? 0 : clamp((8 - pitch()) * 0.08 - ac.omega.x * 0.5);
    if (!ac.onGround && !liftoff) liftoff = { dist: Math.round(ac.pos.clone().sub(x0).length()), kt: Math.round(ias), t: +t.toFixed(1) };
  });
  if (!ok) return { name: A.name, rest, crashed: ac.crashed };
  // climb at Vy, flaps up, gear up
  c.flaps = 0; c.gearDown = false;
  let climb = 0;
  step(240 * 40, () => { level(); const ias = ac.ias * KT; c.elevator = clamp((ias - A.speeds.vy) * 0.03 - ac.omega.x * 0.4 + 0.1); });
  const vsSamples: number[] = [];
  step(240 * 10, () => { level(); const ias = ac.ias * KT; c.elevator = clamp((ias - A.speeds.vy) * 0.03 - ac.omega.x * 0.4 + 0.1); vsSamples.push(vs()); });
  climb = Math.round(vsSamples.reduce((a, b) => a + b, 0) / vsSamples.length);
  const climbIas = Math.round(ac.ias * KT);
  // level flight at full power: hold altitude
  const hold = ac.pos.y;
  step(240 * 90, () => { level(); c.elevator = clamp((hold - ac.pos.y) * 0.02 - ac.vel.y * 0.08 - ac.omega.x * 0.5 + 0.05); });
  const vmax = Math.round(ac.ias * KT);
  // power-off stall, clean: idle, hold altitude until the wing quits
  c.throttle = 0; let minIas = 999;
  const h2 = ac.pos.y;
  step(240 * 60, () => { level(); c.elevator = clamp((h2 - ac.pos.y) * 0.03 - ac.vel.y * 0.1 - ac.omega.x * 0.4 + 0.1); const ias = ac.ias * KT; if (ias > 15) minIas = Math.min(minIas, ias); });
  return {
    name: A.name, rest, liftoff, climbFpmAtVy: climb, climbIas, levelFullPowerKt: vmax, stallKt: Math.round(minIas), gearPos: +ac.gearPos.toFixed(2),
    poh: { vr: A.speeds.vr, vy: A.speeds.vy, vs1: A.speeds.vs1, vno: A.speeds.vno }, crashed: ac.crashed,
  };
}

for (const A of [P2002, P2006T, P2010, C152, C172, V35, L200]) console.log(JSON.stringify(run(A)));
