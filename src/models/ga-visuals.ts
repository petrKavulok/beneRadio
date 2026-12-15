// The FlightGear-based extra types (GPL models, see public/models/*/LICENSE|COPYING and README credits):
// Cessna 152 (FGAddon c152), Cessna 172 (c172p-team), Tecnam P2010 (helijah).
import { fgVisual, hueShift, type FgModelSpec, type LiveryDef } from './fg-visual';
import { C152, C172, P2010 } from '../sim/ga-aircraft';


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

export const GA_SPECS = { c152: C152_SPEC, c172: C172_SPEC, p2010: P2010_SPEC } as const;
export type GaId = keyof typeof GA_SPECS;
export const gaVisual = (id: GaId, livery: string) => fgVisual(GA_SPECS[id], livery);
