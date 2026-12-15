// All flyable types: flight model, liveries (+ labels), registration style, chase-camera distance.
import type { AircraftParams } from './sim/fdm';
import { P2002 } from './sim/p2002';
import { P2006T } from './sim/p2006t';
import { L200 } from './sim/ga-aircraft';
import { LIVERIES, SCHOOL, type VisualId } from './models/visuals';
import { P2006T_LIVERIES } from './models/p2006t-visual';
import { GA_SPECS } from './models/ga-visuals';
import { L200_LIVERIES, l200LiveryLabel } from './models/l200-visual';

export interface TypeInfo {
  id: VisualId; label: string; params: AircraftParams;
  liveries: string[]; liveryLabel: (l: string) => string;
  /** localStorage key of the chosen livery (old keys kept for the two Tecnams) */
  liveryKey: string;
  /** 'military' = 4-digit serial (Czech Air Force P2006T), else civil registration */
  regKind: 'civil' | 'military';
  camDist: number;
}

const p2002Label = (l: string) => (l === SCHOOL ? 'Bene' : l === 'Hot-Rod-Flames' ? '🔥 Hot Rod Flames' : l.replace(/_/g, ' '));
const p2006Label = (l: string) => (l === 'CZ-Military' ? '🎖 Czech Air Force (grey)' : l.replace(/_/g, ' '));
const ga = (id: keyof typeof GA_SPECS, label: string, camDist: number): TypeInfo => {
  const s = GA_SPECS[id];
  return { id, label, params: s.params, liveries: s.liveries.map((l) => l.id), liveryLabel: (l) => s.liveries.find((x) => x.id === l)?.label ?? l, liveryKey: `lkbe.livery.${id}`, regKind: 'civil', camDist };
};

export const TYPES: TypeInfo[] = [
  { id: 'detailed', label: 'Tecnam P2002 Sierra', params: P2002, liveries: LIVERIES, liveryLabel: p2002Label, liveryKey: 'lkbe.livery', regKind: 'civil', camDist: 13 },
  { id: 'p2006t', label: 'Tecnam P2006T (twin)', params: P2006T, liveries: P2006T_LIVERIES, liveryLabel: p2006Label, liveryKey: 'lkbe.livery.p2006t', regKind: 'military', camDist: 17 },
  ga('p2010', 'Tecnam P2010', 14),
  ga('c152', 'Cessna 152', 14),
  ga('c172', 'Cessna 172', 15),
  ga('v35', 'Beechcraft Bonanza V35 (V-tail)', 15),
  { id: 'l200', label: 'Let L-200 Morava (twin)', params: L200, liveries: L200_LIVERIES, liveryLabel: l200LiveryLabel, liveryKey: 'lkbe.livery.l200', regKind: 'civil', camDist: 17 },
];
export const typeOf = (id: string) => TYPES.find((t) => t.id === id) ?? TYPES[0];
