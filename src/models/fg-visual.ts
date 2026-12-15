// Generic visual for a FlightGear aircraft model: the .ac geometry, the model XML's rotate / spin
// animations (control surfaces, flaps, propeller, gear retraction, steering, wheels) and repainted liveries.
// The AC group hierarchy is rebuilt so animations can target groups by name; each animation becomes a
// transform T(c)·R·T(−c) in model coordinates inserted above its target, in XML order – exactly how
// FlightGear nests them (e.g. gear retraction › steering › wheel spin).
import * as THREE from 'three';
import { parseAC, buildAC } from './ac3d';
import type { AircraftVisual } from './visuals';
import type { AircraftParams, Controls } from '../sim/fdm';
import { LOW_MEM } from '../quality';

type Img = HTMLImageElement | HTMLCanvasElement;
export interface LiveryDef {
  id: string; label: string;
  /** repaint one of the model's paint textures (null = keep the original); meshes = the meshes using it */
  paint?: (src: Img, texName: string, meshes: THREE.Mesh[]) => HTMLCanvasElement | null;
}
export interface FgModelSpec {
  dir: string; ac: string; xml: string;
  params: AircraftParams;
  /** AC texture name → file in the model folder (null = no texture, plain material colour) */
  textures: Record<string, string | null>;
  /** AC texture names a livery repaints */
  paintTextures: string[];
  liveries: LiveryDef[];
  /** objects not built at all (FlightGear helpers: chocks, plugs, hotspots, light cones …) */
  hide?: RegExp;
  /** propeller parts: blades shown when slow, blur/disc when fast (never in cockpit view) */
  prop: { slow: string[]; fast: string[]; fastRpm?: number };
  /** per-model sign fixes for the FlightGear surface conventions */
  sign?: Partial<Record<'aileron' | 'rightAileron' | 'elevator' | 'rudder' | 'rvRudder' | 'steer', number>>;
}

const BASE = import.meta.env.BASE_URL + 'models/';
const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v));

// ---------- loading (shared per model folder)
interface Loaded { ac: ReturnType<typeof parseAC>; xml: string; img: Map<string, Img> }
const cache = new Map<string, Promise<Loaded>>();
function load(spec: FgModelSpec) {
  let p = cache.get(spec.dir);
  if (p) return p;
  const url = (f: string) => `${BASE}${spec.dir}/${f}`;
  const txt = (f: string) => fetch(url(f)).then((r) => { if (!r.ok) throw new Error(`${spec.dir}/${f} ${r.status}`); return r.text(); });
  const image = (f: string) => new THREE.ImageLoader().loadAsync(url(f)).then((im): Img => {
    // phones: textures at most 1024 px
    if (!LOW_MEM || im.width <= 1024) return im;
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    c.getContext('2d')!.drawImage(im, 0, 0, 1024, 1024);
    return c;
  });
  const files = [...new Set(Object.values(spec.textures).filter((f): f is string => !!f))];
  p = (async () => {
    const [ac, xml, ...imgs] = await Promise.all([txt(spec.ac), txt(spec.xml), ...files.map(image)]);
    return { ac: parseAC(ac as string), xml: xml as string, img: new Map(files.map((f, i) => [f, imgs[i] as Img])) };
  })();
  cache.set(spec.dir, p);
  return p;
}

// ---------- recolouring helpers for liveries
/** Rotate the hue of strongly coloured pixels (stripes, swooshes); whites, greys and darks stay. */
export function hueShift(deg: number, satMul = 1) {
  return (src: Img): HTMLCanvasElement => {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const r = a[i] / 255, gg = a[i + 1] / 255, b = a[i + 2] / 255;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), v = mx, s = mx ? (mx - mn) / mx : 0;
      if (s < 0.3 || v < 0.12) continue;
      let h = mx === mn ? 0 : mx === r ? ((gg - b) / (mx - mn)) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4;
      h = (h * 60 + deg + 720) % 360;
      const s2 = Math.min(1, s * satMul), C = v * s2, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - C;
      const [r1, g1, b1] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
      a[i] = (r1 + m) * 255; a[i + 1] = (g1 + m) * 255; a[i + 2] = (b1 + m) * 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  };
}

// ---------- XML animations
interface Anim { spin: boolean; value: () => number | undefined; factor: number; offset: number; table: [number, number][] | null; c: THREE.Vector3; axis: THREE.Vector3; pivots: THREE.Object3D[]; angle: number }
const tmpM = new THREE.Matrix4(), tmpT = new THREE.Matrix4(), tmpQ = new THREE.Quaternion();
function interp(t: [number, number][], v: number) {
  if (v <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (v <= t[i][0]) { const [a, b] = [t[i - 1], t[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0] || 1); }
  return t[t.length - 1][1];
}

export async function fgVisual(spec: FgModelSpec, livery: string): Promise<AircraftVisual> {
  const L = await load(spec);
  const P = spec.params, shift = P.modelShift ?? 0;
  const fg = (x: number, y: number, z: number) => new THREE.Vector3(y, z, x + shift);
  const fgDir = (x: number, y: number, z: number) => new THREE.Vector3(y, z, x);

  // base textures (shared by every instance of this type)
  const baseTex = new Map<string, THREE.Texture>();
  for (const [name, file] of Object.entries(spec.textures)) {
    if (!file) continue;
    const t = new THREE.Texture(L.img.get(file)!); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
    t.userData.texName = name;
    baseTex.set(name, t);
  }
  const flat = buildAC(L.ac, { textures: (n) => baseTex.get(n) ?? null, offset: new THREE.Vector3(shift, 0, 0), skip: (n) => !!spec.hide?.test(n) });

  // rebuild the AC group hierarchy (identity transforms, vertices are baked in model coordinates)
  const root = new THREE.Group();
  const groupNode = new Map<string, THREE.Object3D>();
  for (const m of [...flat.children] as THREE.Mesh[]) {
    let parent: THREE.Object3D = root, path = '';
    for (const gname of (m.userData.groups as string[]) ?? []) {
      path += '/' + gname;
      let gnode = groupNode.get(path);
      if (!gnode) { gnode = new THREE.Group(); gnode.name = gname; parent.add(gnode); groupNode.set(path, gnode); }
      parent = gnode;
    }
    parent.add(m);
  }
  const byName = (n: string) => { const out: THREE.Object3D[] = []; root.traverse((o) => { if (o.name === n && !o.userData.pivot) out.push(o); }); return out; };

  // live values the animations read
  const st = { ail: 0, elev: 0, rud: 0, trim: 0, flap: 0, gear: 1, gs: 0, rpm: [0, 0] as number[] };
  // FlightGear models differ: elevator is usually push-positive; some expect the right aileron un-negated
  const sg = { aileron: 1, rightAileron: -1, elevator: 1, rudder: 1, rvRudder: 1, steer: 1, ...spec.sign };
  const value = (prop: string): (() => number | undefined) | null => {
    const p = prop.replace(/^\//, '').replace(/\[0\]/g, '');
    let m: RegExpMatchArray | null;
    switch (p) {
      case 'surface-positions/left-aileron-pos-norm': return () => sg.aileron * st.ail;
      case 'surface-positions/right-aileron-pos-norm': return () => sg.rightAileron * sg.aileron * st.ail;
      case 'surface-positions/aileron-pos-norm': return () => sg.aileron * st.ail;
      case 'surface-positions/elevator-pos-norm': return () => sg.elevator * st.elev;
      case 'surface-positions/rudder-pos-norm': return () => sg.rudder * st.rud;
      case 'surface-positions/flap-pos-norm': return () => st.flap;
      case 'surface-positions/rvator-left-pos-norm': return () => clamp(sg.elevator * st.elev + sg.rvRudder * st.rud);
      case 'surface-positions/rvator-right-pos-norm': return () => clamp(sg.elevator * st.elev - sg.rvRudder * st.rud);
      case 'controls/flight/elevator-trim': case 'surface-positions/elevator-trim-norm': return () => st.trim;
      case 'gear/gear/steering-norm': return () => sg.steer * st.rud * st.gear;
    }
    if ((m = p.match(/^engines\/engine(?:\[(\d)\])?\/rpm$/))) { const i = +(m[1] ?? 0); return () => st.rpm[i] ?? st.rpm[0]; }
    if (/^gear\/gear(?:\[\d\])?\/position-norm$/.test(p)) return () => st.gear;
    if (/^gear\/gear(?:\[\d\])?\/rollspeed-ms$/.test(p)) return () => st.gs;
    return null; // unsupported (compression, doors, lights, expressions …): not animated
  };

  const anims: Anim[] = [];
  const doc = new DOMParser().parseFromString(L.xml, 'application/xml');
  const num = (el: Element | null | undefined, tag: string, def = 0) => { const t = el?.getElementsByTagName(tag)[0]?.textContent; return t != null && t.trim() !== '' ? parseFloat(t) : def; };
  const animEls = Array.from(doc.getElementsByTagName('animation'));
  const kidsOf = (a: Element, tag: string) => Array.from(a.children).filter((k) => k.tagName === tag);
  // animations with a <name> define a group other animations can target (e.g. "Nose_Gear_Group")
  const named = new Map<string, string[]>();
  for (const a of animEls) {
    const nm = kidsOf(a, 'name')[0]?.textContent?.trim();
    if (nm) named.set(nm, kidsOf(a, 'object-name').map((o) => o.textContent!.trim()));
  }
  const expand = (n: string, seen = new Set<string>()): string[] => {
    if (seen.has(n)) return [];
    seen.add(n);
    const g = named.get(n);
    return g ? g.flatMap((x) => expand(x, seen)) : [n];
  };
  /** Node to wrap for a target: climb over pivots that only concern objects of this animation (FlightGear nesting). */
  const wrapNode = (node: THREE.Object3D, members: Set<string>) => {
    let t = node;
    while (t.parent && t.parent.userData.pivot && [...(t.parent.userData.members as Set<string>)].every((x) => members.has(x))) t = t.parent;
    return t;
  };
  for (const a of animEls) {
    const kids = (tag: string) => kidsOf(a, tag);
    const type = kids('type')[0]?.textContent?.trim();
    if (type !== 'rotate' && type !== 'spin') continue;
    const prop = kids('property')[0]?.textContent?.trim();
    const val = prop ? value(prop) : null;
    if (!val) continue;
    const members = new Set(kids('object-name').flatMap((o) => expand(o.textContent!.trim())));
    const targets = [...new Set([...members].flatMap(byName).map((n) => wrapNode(n, members)))];
    if (!targets.length) continue;
    const axEl = kids('axis')[0], cEl = kids('center')[0];
    let c: THREE.Vector3, axis: THREE.Vector3;
    if (axEl && axEl.getElementsByTagName('x1-m').length) {
      const p1 = fg(num(axEl, 'x1-m'), num(axEl, 'y1-m'), num(axEl, 'z1-m')), p2 = fg(num(axEl, 'x2-m'), num(axEl, 'y2-m'), num(axEl, 'z2-m'));
      c = p1; axis = p2.clone().sub(p1);
    } else {
      c = cEl ? fg(num(cEl, 'x-m'), num(cEl, 'y-m'), num(cEl, 'z-m')) : fg(0, 0, 0);
      axis = fgDir(num(axEl, 'x'), num(axEl, 'y'), num(axEl, 'z', axEl ? 0 : 1));
    }
    if (axis.lengthSq() < 1e-9) continue;
    axis.normalize();
    const tEl = kids('interpolation')[0];
    const table = tEl ? Array.from(tEl.getElementsByTagName('entry')).map((e) => [num(e, 'ind'), num(e, 'dep')] as [number, number]) : null;
    // insert a pivot above each target
    const pivots = targets.map((t) => {
      const pv = new THREE.Group(); pv.matrixAutoUpdate = false; pv.userData.pivot = true; pv.userData.members = members;
      const parent = t.parent!; parent.add(pv); parent.remove(t); pv.add(t);
      return pv;
    });
    anims.push({ spin: type === 'spin', value: val, factor: num(a, 'factor', 1) || (table ? 1 : 1), offset: num(a, 'offset-deg'), table, c, axis, pivots, angle: num(a, 'starting-position-deg') });
  }
  const applyAnim = (an: Anim, deg: number) => {
    tmpQ.setFromAxisAngle(an.axis, THREE.MathUtils.degToRad(deg));
    tmpM.makeTranslation(an.c.x, an.c.y, an.c.z).multiply(tmpT.makeRotationFromQuaternion(tmpQ)).multiply(new THREE.Matrix4().makeTranslation(-an.c.x, -an.c.y, -an.c.z));
    for (const pv of an.pivots) { pv.matrix.copy(tmpM); pv.matrixWorldNeedsUpdate = true; }
  };

  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial; m.castShadow = !mat.transparent; } });
  const slow = spec.prop.slow.flatMap(byName), fast = spec.prop.fast.flatMap(byName);
  const maxFlap = P.flaps[P.flaps.length - 1].deg;
  let flapPos = 0;

  // liveries: repaint the paint textures (cached per livery)
  const painted = new Map<string, Map<string, THREE.Texture>>();
  const paintFor = (id: string) => {
    let m = painted.get(id);
    if (m) return m;
    m = new Map();
    const def = spec.liveries.find((l) => l.id === id) ?? spec.liveries[0];
    for (const tn of spec.paintTextures) {
      const base = baseTex.get(tn);
      const users: THREE.Mesh[] = [];
      root.traverse((o) => { const mm = (o as THREE.Mesh).material; if ((o as THREE.Mesh).isMesh && (Array.isArray(mm) ? mm : [mm]).some((x) => (x as THREE.MeshStandardMaterial).map?.userData.texName === tn)) users.push(o as THREE.Mesh); });
      const cv = base && def.paint ? def.paint(base.image as Img, tn, users) : null;
      if (!base) continue;
      if (!cv) { m.set(tn, base); continue; }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.texName = tn;
      m.set(tn, t);
    }
    painted.set(id, m);
    return m;
  };

  const v: AircraftVisual = {
    root, eye: P.eye.clone(),
    animate(c: Controls, rpm, dt, gs, cockpit, extra) {
      st.ail = c.aileron; st.elev = c.elevator; st.rud = c.rudder; st.trim = c.trim; st.gs = gs;
      st.gear = extra?.gearPos ?? 1;
      st.rpm = extra?.rpms?.length ? extra.rpms : [rpm];
      flapPos += ((P.flaps[c.flaps]?.deg ?? 0) / maxFlap - flapPos) * Math.min(1, dt * 0.8);
      st.flap = flapPos;
      for (const an of anims) {
        const x = an.value();
        if (x === undefined) continue;
        if (an.spin) {
          const r = an.table ? interp(an.table, x) : x * an.factor; // rpm
          an.angle = (an.angle + r * 6 * dt) % 360;
          applyAnim(an, an.angle);
        } else applyAnim(an, an.table ? interp(an.table, x) : x * an.factor + an.offset);
      }
      const r0 = Math.max(...st.rpm), fastOn = r0 >= (spec.prop.fastRpm ?? 1000);
      for (const o of slow) o.visible = !fastOn;
      for (const o of fast) o.visible = fastOn && !cockpit;
    },
    setLivery(name: string) {
      const m = paintFor(name);
      root.traverse((o) => {
        const mm = (o as THREE.Mesh).material;
        for (const x of (Array.isArray(mm) ? mm : mm ? [mm] : []) as THREE.MeshStandardMaterial[]) {
          const tn = x.map?.userData.texName as string | undefined;
          if (tn && m.has(tn) && x.map !== m.get(tn)) { x.map = m.get(tn)!; x.needsUpdate = true; }
        }
      });
    },
    clone: () => { throw new Error('use fgVisual()'); },
  };
  v.setLivery(livery);
  return v;
}

/**
 * Paint a texture in 3D: every texel covered by a mesh's UV triangles gets a colour from the
 * point on the aircraft it maps to (part name, model-space position and normal). Used where a
 * model has no usable paint texture (Bonanza).
 */
export function paintByGeometry(size: number, colour: (part: string, p: THREE.Vector3, n: THREE.Vector3) => [number, number, number]) {
  return (_src: Img, _tex: string, meshes: THREE.Mesh[]): HTMLCanvasElement => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d')!; const img = g.createImageData(size, size), a = img.data;
    const P = new THREE.Vector3(), N = new THREE.Vector3();
    for (const m of meshes) {
      const pos = m.geometry.getAttribute('position'), nor = m.geometry.getAttribute('normal'), uv = m.geometry.getAttribute('uv');
      if (!pos || !uv || !(pos as THREE.BufferAttribute).array) continue;
      for (let t = 0; t + 2 < pos.count; t += 3) {
        const U = [0, 1, 2].map((k) => uv.getX(t + k) * size), V = [0, 1, 2].map((k) => (1 - uv.getY(t + k)) * size);
        const x0 = Math.max(0, Math.floor(Math.min(...U)) - 1), x1 = Math.min(size - 1, Math.ceil(Math.max(...U)) + 1);
        const y0 = Math.max(0, Math.floor(Math.min(...V)) - 1), y1 = Math.min(size - 1, Math.ceil(Math.max(...V)) + 1);
        const det = (V[1] - V[2]) * (U[0] - U[2]) + (U[2] - U[1]) * (V[0] - V[2]);
        if (Math.abs(det) < 1e-9) continue;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const w0 = ((V[1] - V[2]) * (px - U[2]) + (U[2] - U[1]) * (py - V[2])) / det;
          const w1 = ((V[2] - V[0]) * (px - U[2]) + (U[0] - U[2]) * (py - V[2])) / det;
          const w2 = 1 - w0 - w1, e = -1.5 / Math.max(8, Math.abs(det) ** 0.5); // ~1 px bleed against seams
          if (w0 < e || w1 < e || w2 < e) continue;
          P.set(0, 0, 0); N.set(0, 0, 0);
          for (const [k, w] of [[0, w0], [1, w1], [2, w2]] as const) {
            P.x += pos.getX(t + k) * w; P.y += pos.getY(t + k) * w; P.z += pos.getZ(t + k) * w;
            if (nor) { N.x += nor.getX(t + k) * w; N.y += nor.getY(t + k) * w; N.z += nor.getZ(t + k) * w; }
          }
          const [r, gg, b] = colour(m.name, P, N.normalize());
          const i = (y * size + x) * 4; a[i] = r; a[i + 1] = gg; a[i + 2] = b; a[i + 3] = 255;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  };
}
