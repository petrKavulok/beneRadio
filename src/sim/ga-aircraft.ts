// Flight-model parameters for the extra trainer / touring types (approximate, from public POH figures).
// Body frame as everywhere: nose -z, up +y, right +x, origin ≈ CG. Gear / structure points were measured
// on the FlightGear models (scripts/model-measure.ts) after shifting them so the CG lands at the origin.
// Stall speeds are consistent with mass, wing area and clMax (Vs = √(2W / ρ S CLmax)).
import * as THREE from 'three';
import type { AircraftParams, EngineDef } from './fdm';

/** Lycoming / Continental style direct-drive engine. */
const piston = (pos: [number, number, number], hp: number, staticThrust: number, maxRpm: number, torqueYaw = 0.04, propEff = 0.76): EngineDef =>
  ({ pos, power: hp * 745.7, propEff, staticThrust, idleRpm: 700, maxRpm, torqueYaw });
/** Tachometer for direct-drive engines: 0–3500 rpm in hundreds. */
const directTach = (green: [number, number], red: number) => ({ max: 3500, green, yellow: null, red, step: 500, label: 'RPM ×100', div: 100 });

const flaps = (to: number, ldg: number, dto: number, dldg: number) => [
  { deg: 0, dCL: 0, dCLmax: 0, dCD: 0, dCm: 0 },
  { deg: to, dCL: dto, dCLmax: dto * 0.9, dCD: 0.008 + to * 0.0004, dCm: -0.02 },
  { deg: ldg, dCL: dldg, dCLmax: dldg * 0.9, dCD: 0.02 + ldg * 0.0012, dCm: -0.045 },
] as const;

// ---------- Cessna 152: high wing, 110 hp O-235, fixed gear, flaps 10° / 30°
const k152 = 50000, c152 = 5000;
export const C152: AircraftParams = {
  name: 'Cessna 152', radioType: 'Cessna 152', modelShift: -1.95,
  mass: 720, S: 14.9, b: 10.1, c: 1.47, inertia: [1150, 1700, 1050],
  engines: [piston([0, 0.05, -1.75], 110, 1750, 2550, 0.04, 0.68)],
  propWash: 0.3, retractable: false, gearDrag: 0, gearTime: 1,
  cl0: 0.3, clAlpha: 4.9, clMax: 1.5, cd0: 0.034, k: 0.058, cyBeta: -0.6,
  flaps: flaps(10, 30, 0.2, 0.55),
  cm0: 0.04, cmAlpha: -1.15, cmq: -20, cmDe: 0.32,
  clBeta: -0.095, clp: -0.5, clr: 0.1, clDa: 0.05,
  cnBeta: 0.07, cnr: -0.12, cnp: -0.04, cnDr: 0.025, cnDa: -0.006,
  noseSteer: 0.3, rollFriction: 0.045, brakeFriction: 0.55, sideFriction: 0.6,
  gear: [
    { name: 'nose', p: [0, -1.19, -1.12], k: k152 * 0.7, c: c152 * 0.7 },
    { name: 'left main', p: [-1.14, -1.19, 0.48], k: k152, c: c152 },
    { name: 'right main', p: [1.14, -1.19, 0.48], k: k152, c: c152 },
  ],
  structure: [
    { name: 'Propeller', p: [0, -0.95, -1.74] },
    { name: 'Tail', p: [0, -0.35, 4.4] },
    { name: 'Left wingtip', p: [-5.0, 0.55, 0.25] },
    { name: 'Right wingtip', p: [5.0, 0.55, 0.25] },
    { name: 'Belly', p: [0, -0.58, 0.6] },
  ],
  restHeight: 1.16, restPitch: 0,
  eye: new THREE.Vector3(-0.27, 0.42, 0.2),
  speeds: { vs0: 35, vs1: 40, vr: 50, vx: 55, vy: 67, vfe: 85, vno: 111, vne: 149, approach: 60, whiteTop: 85 },
  tach: directTach([1900, 2550], 2550),
};

// ---------- Cessna 172: high wing, 160 hp O-320, fixed gear, flaps 10° / 30°
const k172 = 65000, c172 = 6500;
export const C172: AircraftParams = {
  name: 'Cessna 172', radioType: 'Cessna 172', modelShift: -0.15,
  mass: 1000, S: 16.2, b: 11.0, c: 1.5, inertia: [1800, 2600, 1500],
  engines: [piston([0, 0, -1.96], 160, 2250, 2700, 0.04, 0.69)],
  propWash: 0.3, retractable: false, gearDrag: 0, gearTime: 1,
  cl0: 0.31, clAlpha: 4.8, clMax: 1.55, cd0: 0.031, k: 0.054, cyBeta: -0.6,
  flaps: flaps(10, 30, 0.2, 0.5),
  cm0: 0.04, cmAlpha: -1.15, cmq: -21, cmDe: 0.3,
  clBeta: -0.09, clp: -0.5, clr: 0.1, clDa: 0.05,
  cnBeta: 0.075, cnr: -0.13, cnp: -0.04, cnDr: 0.026, cnDa: -0.006,
  noseSteer: 0.3, rollFriction: 0.04, brakeFriction: 0.55, sideFriction: 0.6,
  gear: [
    { name: 'nose', p: [0, -1.37, -1.26], k: k172 * 0.7, c: c172 * 0.7 },
    { name: 'left main', p: [-1.11, -1.33, 0.38], k: k172, c: c172 },
    { name: 'right main', p: [1.11, -1.33, 0.38], k: k172, c: c172 },
  ],
  structure: [
    { name: 'Propeller', p: [0, -1.0, -1.96] },
    { name: 'Tail', p: [0, -0.62, 4.55] },
    { name: 'Left wingtip', p: [-5.6, 0.45, 0.4] },
    { name: 'Right wingtip', p: [5.6, 0.45, 0.4] },
    { name: 'Belly', p: [0, -0.82, 0.5] },
  ],
  restHeight: 1.31, restPitch: 0,
  eye: new THREE.Vector3(-0.28, 0.3, 0.22),
  speeds: { vs0: 40, vs1: 48, vr: 55, vx: 62, vy: 74, vfe: 85, vno: 129, vne: 163, approach: 65, whiteTop: 85 },
  tach: directTach([2100, 2700], 2700),
};

// ---------- Tecnam P2010: high wing, 180 hp IO-360, fixed gear, flaps 15° / 40°
const k2010 = 62000, c2010 = 6200;
export const P2010: AircraftParams = {
  name: 'Tecnam P2010', radioType: 'P2010', modelShift: 1.15,
  mass: 1050, S: 13.9, b: 10.3, c: 1.35, inertia: [1700, 2500, 1400],
  engines: [piston([0, -0.09, -2.25], 180, 2450, 2700, 0.04, 0.71)],
  propWash: 0.3, retractable: false, gearDrag: 0, gearTime: 1,
  cl0: 0.3, clAlpha: 5.0, clMax: 1.5, cd0: 0.028, k: 0.056, cyBeta: -0.6,
  flaps: flaps(15, 40, 0.25, 0.5),
  cm0: 0.04, cmAlpha: -1.1, cmq: -20, cmDe: 0.3,
  clBeta: -0.09, clp: -0.5, clr: 0.1, clDa: 0.052,
  cnBeta: 0.075, cnr: -0.13, cnp: -0.04, cnDr: 0.026, cnDa: -0.005,
  noseSteer: 0.3, rollFriction: 0.04, brakeFriction: 0.55, sideFriction: 0.6,
  gear: [
    { name: 'nose', p: [0, -1.32, -1.67], k: k2010 * 0.7, c: c2010 * 0.7 },
    { name: 'left main', p: [-1.05, -1.28, 0.36], k: k2010, c: c2010 },
    { name: 'right main', p: [1.05, -1.28, 0.36], k: k2010, c: c2010 },
  ],
  structure: [
    { name: 'Propeller', p: [0, -1.0, -2.25] },
    { name: 'Tail', p: [0, -0.25, 4.7] },
    { name: 'Left wingtip', p: [-5.2, 0.45, 0.35] },
    { name: 'Right wingtip', p: [5.2, 0.45, 0.35] },
    { name: 'Belly', p: [0, -0.68, 0.4] },
  ],
  restHeight: 1.26, restPitch: 0,
  eye: new THREE.Vector3(-0.3, 0.32, -0.05),
  speeds: { vs0: 48, vs1: 56, vr: 60, vx: 70, vy: 80, vfe: 85, vno: 130, vne: 165, approach: 70, whiteTop: 85 },
  tach: directTach([2100, 2700], 2700),
};

// ---------- Beechcraft V35B Bonanza: low wing, V-tail, 285 hp IO-520, retractable gear, flaps 15° / 30°
const kV35 = 90000, cV35 = 9000;
export const V35: AircraftParams = {
  name: 'Beechcraft Bonanza V35', radioType: 'Bonanza', modelShift: -2.2,
  mass: 1500, S: 16.8, b: 10.2, c: 1.7, inertia: [2400, 3400, 2100],
  engines: [piston([0, 0, -2.0], 285, 3500, 2700, 0.05, 0.72)],
  propWash: 0.25, retractable: true, gearDrag: 0.016, gearTime: 7,
  cl0: 0.25, clAlpha: 5.0, clMax: 1.5, cd0: 0.0195, k: 0.055, cyBeta: -0.55,
  flaps: flaps(15, 30, 0.25, 0.55),
  cm0: 0.03, cmAlpha: -1.0, cmq: -19, cmDe: 0.3,
  clBeta: -0.075, clp: -0.48, clr: 0.09, clDa: 0.055,
  cnBeta: 0.065, cnr: -0.12, cnp: -0.035, cnDr: 0.022, cnDa: -0.005,
  noseSteer: 0.3, rollFriction: 0.035, brakeFriction: 0.55, sideFriction: 0.6,
  gear: [
    { name: 'nose', p: [0, -1.28, -1.68], k: kV35 * 0.7, c: cV35 * 0.7 },
    { name: 'left main', p: [-1.49, -1.21, 0.56], k: kV35, c: cV35 },
    { name: 'right main', p: [1.49, -1.21, 0.56], k: kV35, c: cV35 },
  ],
  structure: [
    { name: 'Propeller', p: [0, -1.05, -2.0] },
    { name: 'Tail', p: [0, -0.15, 5.0] },
    { name: 'Left wingtip', p: [-4.8, -0.05, 0.4] },
    { name: 'Right wingtip', p: [4.8, -0.05, 0.4] },
    { name: 'Belly', p: [0, -0.67, 0.4] },
  ],
  restHeight: 1.24, restPitch: 0,
  eye: new THREE.Vector3(-0.3, 0.36, 0.15),
  speeds: { vs0: 53, vs1: 63, vr: 70, vx: 77, vy: 96, vfe: 104, vno: 165, vne: 202, approach: 80, whiteTop: 104 },
  tach: directTach([2100, 2700], 2700),
};

// ---------- Let L-200D Morava: low wing, twin 210 hp Walter M-337, retractable gear, H-tail
const k200 = 110000, c200 = 11000;
const m337 = (x: number): EngineDef => ({ pos: [x, 0.05, -1.75], power: 210 * 745.7, propEff: 0.64, staticThrust: 2600, idleRpm: 700, maxRpm: 2750, torqueYaw: 0.01 });
export const L200: AircraftParams = {
  name: 'Let L-200 Morava', radioType: 'Morava',
  mass: 1900, S: 17.28, b: 12.31, c: 1.45, inertia: [3200, 5500, 3800],
  engines: [m337(-1.95), m337(1.95)],
  propWash: 0.06, retractable: true, gearDrag: 0.018, gearTime: 8,
  cl0: 0.28, clAlpha: 5.0, clMax: 1.45, cd0: 0.032, k: 0.045, cyBeta: -0.6,
  flaps: flaps(15, 40, 0.25, 0.5),
  cm0: 0.04, cmAlpha: -1.1, cmq: -20, cmDe: 0.3,
  clBeta: -0.08, clp: -0.5, clr: 0.1, clDa: 0.05,
  cnBeta: 0.08, cnr: -0.14, cnp: -0.03, cnDr: 0.03, cnDa: -0.004,
  noseSteer: 0.3, rollFriction: 0.035, brakeFriction: 0.55, sideFriction: 0.6,
  gear: [
    { name: 'nose', p: [0, -1.35, -2.2], k: k200 * 0.6, c: c200 * 0.6 },
    { name: 'left main', p: [-1.95, -1.35, 0.45], k: k200, c: c200 },
    { name: 'right main', p: [1.95, -1.35, 0.45], k: k200, c: c200 },
  ],
  structure: [
    { name: 'Nose', p: [0, -0.55, -3.0] },
    { name: 'Left propeller', p: [-1.95, -1.22, -2.1] },
    { name: 'Right propeller', p: [1.95, -1.22, -2.1] },
    { name: 'Tail', p: [0, -0.2, 5.3] },
    { name: 'Left wingtip', p: [-6.15, 0.05, 0.3] },
    { name: 'Right wingtip', p: [6.15, 0.05, 0.3] },
    { name: 'Belly', p: [0, -0.7, 0.3] },
  ],
  restHeight: 1.33, restPitch: 0,
  eye: new THREE.Vector3(-0.3, 0.5, -0.75),
  speeds: { vs0: 57, vs1: 66, vr: 72, vx: 85, vy: 97, vfe: 108, vno: 165, vne: 189, approach: 85, vmc: 70, vyse: 92, whiteTop: 108 },
  tach: directTach([2100, 2750], 2750),
};
