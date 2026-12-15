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
