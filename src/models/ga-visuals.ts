// The FlightGear-based extra types (GPL models, see public/models/*/LICENSE|COPYING and README credits):
// Cessna 152 (FGAddon c152), Cessna 172 (c172p-team), Tecnam P2010 (helijah), Bonanza V35 (FGMEMBERS/beech-v35).
import { fgVisual, hueShift, paintByGeometry, type FgModelSpec, type LiveryDef } from './fg-visual';
import { LOW_MEM } from '../quality';
import { C152, C172, P2010, V35 } from '../sim/ga-aircraft';


// ---------- Bonanza: the model has no paint texture of its own (only a UV check pattern), so liveries are
// painted in 3D: colour by part, plus a cheat line just under the windows along both fuselage sides.
interface BonanzaScheme { fuselage: string; wings: string; tail: string; stripe: string; pin: string }
function bonanzaPaint(s: BonanzaScheme) {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  const F = rgb(s.fuselage), W = rgb(s.wings), T = rgb(s.tail), S = rgb(s.stripe), PIN = rgb(s.pin);
  return paintByGeometry(LOW_MEM ? 1024 : 2048, (part, p, n) => {
    if (/aileron|flap|wing/i.test(part)) return W;
    if (/ruddervator|tail/i.test(part)) return T;
    if (/nosecone|noseprojection/i.test(part)) return S;
    if (part === 'fuselage' || /door/i.test(part)) {
      const side = Math.abs(n.x) > 0.45;
      if (side && p.y > -0.06 && p.y < 0.07) return S;      // cheat line under the windows
      if (side && p.y > -0.11 && p.y <= -0.06) return PIN;  // pin stripe below it
    }
    return F;
  });
}
const BONANZA_LIVERIES: LiveryDef[] = [
  { id: 'Baby-Blue-Pink', label: '🩵 Baby blue & pink', paint: bonanzaPaint({ fuselage: '#a8d8f5', wings: '#f8bcd6', tail: '#f8bcd6', stripe: '#f08fbd', pin: '#ffffff' }) },
  { id: 'Baby-Pink-Blue', label: '🩷 Baby pink & blue', paint: bonanzaPaint({ fuselage: '#f8bcd6', wings: '#a8d8f5', tail: '#a8d8f5', stripe: '#7dbfea', pin: '#ffffff' }) },
  { id: 'Classic', label: 'Classic white & navy', paint: bonanzaPaint({ fuselage: '#f3f3f0', wings: '#f3f3f0', tail: '#f3f3f0', stripe: '#1d3b6e', pin: '#c9a54a' }) },
];

const recolours = (defLabel: string, more: [string, string, number][]): LiveryDef[] =>
  [{ id: 'Default', label: defLabel }, ...more.map(([id, label, deg]) => ({ id, label, paint: hueShift(deg) }))];

export const C152_SPEC: FgModelSpec = {
  dir: 'c152', ac: 'c152.ac', xml: 'c152.xml', params: C152,
  textures: { 'c152.png': 'c152.jpg', 'c152-1.png': 'c152-1.jpg', 'c152-decals.png': 'c152-decals.png', 'c152-decals-2.png': 'c152-decals-2.png', 'glass.png': 'glass.png', 'glass_instr.png': 'glass_instr.png', 'prop.png': 'prop.png' },
  paintTextures: ['c152.png'],
  liveries: recolours('Classic red & gold', [['Blue', 'Blue & violet', 205], ['Green', 'Green & lime', 115]]),
  prop: { slow: ['propeller_slow', 'cone_slow'], fast: ['propellerF', 'cone'] },
  sign: { elevator: -1, rightAileron: 1 },
};

export const C172_SPEC: FgModelSpec = {
  dir: 'c172', ac: 'c172-common.ac', xml: 'c172p.xml', params: C172,
  textures: { 'fuselage.png': 'fuselage.jpg', 'wing.png': 'wing.jpg', 'tail.png': 'tail.jpg', 'prop.png': 'prop.png', 'lights.png': 'lights.png', 'glass-alpha.png': 'glass-alpha.png', 'interior.png': null, 'panel.png': null, 'panel_parts.png': null },
  paintTextures: ['fuselage.png', 'wing.png', 'tail.png'],
  liveries: recolours('Blue swoosh', [['Red', 'Red swoosh', 130], ['Green', 'Green swoosh', -110]]),
  hide: /HotSpot|Hotspot|CowlPlugs|TieDown|courtesyon|lightlanding|lighttaxi|BeaconOffX|blocker/,
  prop: { slow: ['Propeller'], fast: ['Propeller.Fast'] },
  sign: { elevator: -1, rightAileron: 1 },
};

export const P2010_SPEC: FgModelSpec = {
  dir: 'p2010', ac: 'p2010.ac', xml: 'p2010.xml', params: P2010,
  textures: { 'texture.png': 'texture.jpg' },
  paintTextures: ['texture.png'],
  liveries: recolours('Blue swoosh', [['Red', 'Red swoosh', 130], ['Orange', 'Orange swoosh', 165]]),
  hide: /^HDR|^propblur$/,
  prop: { slow: ['helice'], fast: ['propdisc'] },
  sign: { elevator: -1 },
};

export const V35_SPEC: FgModelSpec = {
  dir: 'v35', ac: 'beech35.ac', xml: 'beech-v35.xml', params: V35,
  textures: { 'UVCheck.png': 'ext.png', 'black.png': 'black.png', 'lights.png': 'lights.png', 'prop.png': 'prop.png', 'propdisk.png': 'propdisk.png', 'int.png': null, 'rbf.png': null },
  paintTextures: ['UVCheck.png'],
  liveries: BONANZA_LIVERIES,
  hide: /intakeplug/,
  prop: { slow: ['propeller'], fast: ['propdisk'] },
  sign: { elevator: -1, rvRudder: -1 },
};

export const GA_SPECS = { c152: C152_SPEC, c172: C172_SPEC, p2010: P2010_SPEC, v35: V35_SPEC } as const;
export type GaId = keyof typeof GA_SPECS;
export const gaVisual = (id: GaId, livery: string) => fgVisual(GA_SPECS[id], livery);
