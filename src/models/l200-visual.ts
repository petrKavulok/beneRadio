// Let L-200 Morava, built in code (no free 3D model exists): low wing with dihedral, twin Walter M-337
// nacelles, glazed cabin, H-tail with twin oval fins, retractable tricycle gear. Real dimensions:
// length 8.61 m, span 12.31 m, propeller Ø 2.0 m. Body frame: nose −z, up +y, right +x, origin ≈ CG.
import * as THREE from 'three';
import type { AircraftVisual } from './visuals';
import { L200 } from '../sim/ga-aircraft';

export const L200_LIVERIES = ['Classic', 'Aeroklub', 'Retro'];
const SCHEMES: Record<string, { body: number; stripe: number; stripe2: number; fins: number; label: string }> = {
  Classic: { body: 0xf3f3f0, stripe: 0xc8102e, stripe2: 0x1d3b8a, fins: 0xc8102e, label: 'Classic red & blue' },
  Aeroklub: { body: 0xf3f3f0, stripe: 0x1d5fb4, stripe2: 0xf2c500, fins: 0x1d5fb4, label: 'Aeroklub blue & yellow' },
  Retro: { body: 0xeee3c8, stripe: 0x7a1e1e, stripe2: 0x7a1e1e, fins: 0x7a1e1e, label: 'Retro cream & maroon' },
};
export const l200LiveryLabel = (l: string) => SCHEMES[l]?.label ?? l;

const DIHEDRAL = THREE.MathUtils.degToRad(6);
const WING_Y = -0.5, NACELLE_X = 1.95, NACELLE_Y = -0.22, PROP_Z = -2.1, PROP_R = 1.0;

export function l200Visual(livery = 'Classic', reg = 'OK-SIM'): AircraftVisual {
  const g = new THREE.Group();
  const mat = (color: number, rough = 0.45, metal = 0.05) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const body = mat(0xf3f3f0), stripe = mat(0xc8102e, 0.5), stripe2 = mat(0x1d3b8a, 0.5), fins = mat(0xc8102e, 0.5);
  const dark = mat(0x26282c, 0.8), metal = mat(0x9aa0a6, 0.35, 0.6), tyre = mat(0x161616, 0.9), black = mat(0x0c0c0c, 0.6);
  const glass = new THREE.MeshStandardMaterial({ color: 0x8fb4cc, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false });
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = g, name = '') => {
    const o = new THREE.Mesh(geo, m); o.castShadow = !(m as THREE.MeshStandardMaterial).transparent; o.receiveShadow = true; o.name = name; parent.add(o); return o;
  };
  /** lathe around the z axis (nose −z): [radius, z] profile, optional vertical scale */
  const lathe = (prof: [number, number][], seg = 24, sy = 1) => {
    const geo = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2);
    geo.scale(1, sy, 1); geo.computeVertexNormals(); return geo;
  };

  // ---- fuselage: deep cabin, slim rear cone rising to the tail; cheat lines follow the same profile
  const FUS: [number, number][] = [[0.02, -3.15], [0.3, -3.05], [0.48, -2.75], [0.6, -2.2], [0.66, -1.5], [0.66, -0.4], [0.6, 0.6], [0.48, 1.8], [0.34, 3.0], [0.22, 4.2], [0.13, 5.2], [0.04, 5.55]];
  /** fuselage surface (or a band of it: phi 0 = bottom, π/2 = right side, π = top) */
  const fuselageGeo = (dr = 0, phiStart = 0, phiLen = Math.PI * 2, seg = 28) => {
    const geo = new THREE.LatheGeometry(FUS.map(([r, z]) => new THREE.Vector2(r + dr, z)), seg, phiStart, phiLen).rotateX(Math.PI / 2);
    geo.scale(1, 0.92, 1); geo.translate(0, -0.05, 0);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i); if (z > 0.6) pos.setY(i, pos.getY(i) + (z - 0.6) * 0.055); }
    geo.computeVertexNormals();
    return geo;
  };
  mesh(fuselageGeo(), body);
  for (const [a0, a1, m] of [[0.1, 0.22, stripe], [0.27, 0.31, stripe2]] as [number, number, THREE.Material][]) {
    mesh(fuselageGeo(0.006, Math.PI / 2 - a1, a1 - a0, 2), m);          // right side, just below the middle
    mesh(fuselageGeo(0.006, Math.PI * 1.5 + a0, a1 - a0, 2), m);         // left side
  }
  // glazed cabin ("glasshouse") with frames
  const canopy = mesh(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  canopy.scale.set(0.62, 0.5, 1.45); canopy.position.set(0, 0.4, -0.6);
  for (const z of [-1.75, -1.1, -0.35, 0.35]) {
    const fr = mesh(new THREE.TorusGeometry(1, 0.022, 6, 24, Math.PI), dark);
    const k = Math.sqrt(Math.max(0, 1 - ((z + 0.6) / 1.45) ** 2));
    fr.scale.set(0.62 * k, 0.5 * k, 1); fr.position.set(0, 0.4, z);
  }
  const spine = mesh(new THREE.BoxGeometry(0.05, 0.04, 2.6), dark); spine.position.set(0, 0.9, -0.6);
  // glare shield / panel coaming seen from the cockpit
  const coaming = mesh(new THREE.BoxGeometry(1.1, 0.12, 0.45), black); coaming.position.set(0, 0.2, -1.6);

  // ---- wings (each half in a dihedral group, hinged surfaces follow it)
  const wingShape = (side: number, span: number, c0: number, c1: number, sweepLE: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(side * span, -sweepLE); s.lineTo(side * span, -sweepLE + c1); s.lineTo(0, c0); s.closePath();
    return s;
  };
  // main panel trailing edge (z) at span position x (flaps / ailerons hang behind it)
  const te = (x: number) => 0.7 - 0.52 * x / 6.15;
  const surfaces: Record<string, THREE.Group> = {};
  for (const side of [-1, 1]) {
    const wg = new THREE.Group(); wg.position.set(0, WING_Y, 0); wg.rotation.z = side * DIHEDRAL; g.add(wg);
    // main panel: root chord 1.9 (z −0.85…1.05), tip chord 1.0, slight LE sweep; drawn in x (span) / z
    const geo = new THREE.ExtrudeGeometry(wingShape(side, 6.15, 1.55, 0.78, -0.25), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
    geo.rotateX(Math.PI / 2); geo.translate(0, 0.08, -0.85);
    const w = mesh(geo, body, wg);
    w.geometry.computeVertexNormals();
    // wingtip accent
    const tip = mesh(new THREE.BoxGeometry(0.25, 0.2, 1.0), fins, wg); tip.position.set(side * 6.05, 0.03, 0.05);
    // flap (inner, outboard of the nacelle) and aileron (outer) hinged at ~75 % chord
    const hinged = (name: string, x0: number, x1: number, chord: number) => {
      const pv = new THREE.Group(); pv.position.set(side * (x0 + x1) / 2, 0.02, te((x0 + x1) / 2) - 0.03); pv.name = name; wg.add(pv);
      const s = mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), 0.06, chord), body, pv);
      s.position.z = chord / 2;
      return pv;
    };
    surfaces[`flapIn${side}`] = hinged('flap', 0.7, 1.5, 0.36);
    surfaces[`flap${side}`] = hinged('flap', 2.4, 3.7, 0.36);
    surfaces[`ail${side}`] = hinged('aileron', 3.8, 5.85, 0.3);
  }

  // ---- engine nacelles with propellers
  const props: { group: THREE.Group; blades: THREE.Object3D; disc: THREE.Object3D }[] = [];
  for (const side of [-1, 1]) {
    const x = side * NACELLE_X;
    const nac = mesh(lathe([[0.02, -2.0], [0.24, -1.92], [0.33, -1.6], [0.34, -0.9], [0.3, -0.1], [0.22, 0.6], [0.07, 1.1]], 20, 1.05), body);
    nac.position.set(x, NACELLE_Y, 0);
    const band = mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.12, 20).rotateX(Math.PI / 2), stripe); band.position.set(x, NACELLE_Y, -1.45);
    const exhaust = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8).rotateX(Math.PI / 2), metal); exhaust.position.set(x + side * 0.3, NACELLE_Y - 0.22, -0.7);
    const pg = new THREE.Group(); pg.position.set(x, NACELLE_Y, PROP_Z); g.add(pg);
    mesh(new THREE.ConeGeometry(0.16, 0.42, 18).rotateX(-Math.PI / 2), metal, pg).position.z = -0.08;
    const blades = new THREE.Group(); pg.add(blades);
    for (const a of [0, Math.PI]) {
      const b = mesh(new THREE.BoxGeometry(0.13, PROP_R - 0.14, 0.035), black, blades);
      b.position.set(Math.sin(a) * (PROP_R / 2 + 0.05), Math.cos(a) * (PROP_R / 2 + 0.05), 0.02); b.rotation.z = -a; b.rotation.y = 0.3;
    }
    const disc = mesh(new THREE.CircleGeometry(PROP_R, 40), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), pg);
    disc.castShadow = false;
    props.push({ group: pg, blades, disc });
  }

  // ---- H-tail: stabiliser with elevator, twin oval fins with rudders
  const stab = mesh(new THREE.BoxGeometry(3.7, 0.08, 0.75), body); stab.position.set(0, 0.22, 4.65);
  const elev = new THREE.Group(); elev.position.set(0, 0.22, 5.02); g.add(elev);
  mesh(new THREE.BoxGeometry(3.5, 0.06, 0.42), body, elev).position.z = 0.21;
  const rudders: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const x = side * 1.85;
    const fin = mesh(new THREE.SphereGeometry(1, 20, 14), fins); fin.scale.set(0.05, 0.62, 0.5); fin.position.set(x, 0.32, 4.72);
    const rg = new THREE.Group(); rg.position.set(x, 0.32, 5.05); g.add(rg);
    const r = mesh(new THREE.SphereGeometry(1, 16, 12, 0, Math.PI), fins, rg); r.scale.set(0.045, 0.56, 0.4);
    rudders.push(rg);
  }

  // ---- registration on the rear fuselage
  const regTex = () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const x = c.getContext('2d')!; x.fillStyle = '#1a1a1a'; x.font = 'bold 76px Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(reg, 256, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const regMat = new THREE.MeshBasicMaterial({ map: regTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const side of [-1, 1]) {
    const p = mesh(new THREE.PlaneGeometry(1.35, 0.25), regMat); p.castShadow = false;
    p.position.set(side * 0.41, 0.12, 2.55); p.rotation.y = side * Math.PI / 2; p.rotation.x = 0;
    if (side < 0) p.rotation.y = -Math.PI / 2;
  }

  // ---- retractable gear: legs pivot at the top, wheels spin, nose steers
  const leg = (x: number, y0: number, z: number, len: number, wheelR: number) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y0, z); g.add(pivot);
    const steer = new THREE.Group(); pivot.add(steer);
    mesh(new THREE.CylinderGeometry(0.045, 0.05, len, 10), metal, steer).position.y = -len / 2;
    const wheel = new THREE.Group(); wheel.position.y = -len; steer.add(wheel);
    mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.14, 20).rotateZ(Math.PI / 2), tyre, wheel);
    mesh(new THREE.CylinderGeometry(wheelR * 0.5, wheelR * 0.5, 0.15, 14).rotateZ(Math.PI / 2), metal, wheel);
    return { pivot, steer, wheel };
  };
  const contactY = L200.gear[0].p[1];
  const nose = leg(0, -0.55, -2.2, -0.55 - contactY - 0.19 + 0.02, 0.19);
  const mainL = leg(-NACELLE_X, NACELLE_Y - 0.25, 0.45, NACELLE_Y - 0.25 - contactY - 0.24 + 0.02, 0.24);
  const mainR = leg(NACELLE_X, NACELLE_Y - 0.25, 0.45, NACELLE_Y - 0.25 - contactY - 0.24 + 0.02, 0.24);

  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.MeshStandardMaterial).transparent) m.castShadow = true; });

  let spinL = 0, spinR = 0, roll = 0, flapPos = 0;
  const v: AircraftVisual = {
    root: g, eye: L200.eye.clone(),
    animate(c, rpm, dt, gs, cockpit, extra) {
      const gear = extra?.gearPos ?? 1;
      flapPos += (([0, 15, 40][c.flaps] / 40) - flapPos) * Math.min(1, dt * 0.4);
      for (const side of [-1, 1]) {
        surfaces[`ail${side}`].rotation.x = -side * c.aileron * 0.28; // right roll: right aileron up
        surfaces[`flap${side}`].rotation.x = surfaces[`flapIn${side}`].rotation.x = flapPos * 0.7;
      }
      elev.rotation.x = -c.elevator * 0.35 - c.trim * 0.05; // pull: trailing edge up
      for (const r of rudders) r.rotation.y = c.rudder * 0.4; // right rudder: trailing edge right
      // gear: up = legs swing forward (nose) / aft (mains) into the nacelles
      nose.pivot.rotation.x = -(1 - gear) * 1.5;
      mainL.pivot.rotation.x = mainR.pivot.rotation.x = (1 - gear) * 1.45;
      nose.steer.rotation.y = -c.rudder * 0.4 * gear;
      roll += (gs / 0.21) * dt;
      nose.wheel.rotation.x = -roll; mainL.wheel.rotation.x = mainR.wheel.rotation.x = -roll * 0.8;
      const rl = extra?.rpms?.[0] ?? rpm, rr = extra?.rpms?.[1] ?? rpm;
      spinL += (rl / 60) * Math.PI * 2 * dt; spinR -= (rr / 60) * Math.PI * 2 * dt;
      props[0].blades.rotation.z = spinL % (Math.PI * 2); props[1].blades.rotation.z = spinR % (Math.PI * 2);
      props[0].blades.visible = rl < 1000; props[1].blades.visible = rr < 1000;
      props[0].disc.visible = rl >= 1000 && !cockpit; props[1].disc.visible = rr >= 1000 && !cockpit;
      coaming.visible = cockpit;
    },
    setLivery(name: string, regOverride?: string) {
      const s = SCHEMES[name] ?? SCHEMES.Classic;
      body.color.setHex(s.body); stripe.color.setHex(s.stripe); stripe2.color.setHex(s.stripe2); fins.color.setHex(s.fins);
      if (regOverride && regOverride !== reg) { reg = regOverride; regMat.map?.dispose(); regMat.map = regTex(); regMat.needsUpdate = true; }
    },
    clone: () => l200Visual(livery, reg),
  };
  v.setLivery(livery);
  return v;
}
