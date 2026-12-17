// Airframe damage from abuse: flap and gear overspeed, flutter beyond Vne, full control deflections
// above Va and load factors beyond the limit / ultimate load. "Fun-realistic": real aircraft have
// margins and no two failures look alike, so stress builds up over seconds, faster the further
// past the limit you are, and each side has its own slightly random strength (one flap goes first).
import type { AircraftParams } from './fdm';

/** Parts that can come off (the visual breaks the matching meshes away as debris). */
export type Part = 'flapL' | 'flapR' | 'ailL' | 'ailR' | 'elevator' | 'rudder' | 'gearDoors' | 'wings';
export type FlapCond = 'ok' | 'jammed' | 'gone';
export interface DamageEvent { text: string; part?: Part; fatal?: boolean }

/** Structural limits; defaults for types that don't give their own. */
export function limitsOf(A: AircraftParams) {
  const L = A.limits;
  const fTo = A.flaps.length > 2 ? A.flaps[1].deg : A.flaps[A.flaps.length - 1].deg;
  return {
    va: L?.va ?? Math.round(A.speeds.vne * 0.66), vle: L?.vle ?? null, n: L?.n ?? [3.8, -1.52] as const,
    nFlaps: L?.nFlaps ?? null,
    /** Vfe for a flap deflection: up to the T/O setting the (higher) T/O limit, beyond it the full-flap one */
    vfe: (deg: number) => (deg <= fTo + 0.5 ? A.speeds.vfeTo ?? A.speeds.vfe : A.speeds.vfe),
  };
}

export interface DamageInput {
  iasKt: number; nz: number; onGround: boolean;
  flapFrac: readonly [number, number]; flapDeg: readonly [number, number];
  gearPos: number; aileron: number; rudder: number;
}

const KT = (v: number) => Math.round(v);
const SIDE = ['Left', 'Right'] as const;

export class Damage {
  flap: [FlapCond, FlapCond] = ['ok', 'ok'];
  gone = new Set<Part>();
  gearJammed = false;
  /** permanent wing deformation after an over-g, 0..1 (1 = just below ultimate load) */
  bent = 0;
  bentSide = 1;
  /** 0..1 airframe shaking (flutter near Vne, flap buffet) for camera / surfaces */
  buffet = 0;
  /** in-flight breakup reason (the wreck then falls) */
  breakup: string | null = null;
  /** limit warnings active right now (shown while they last) */
  warnings: string[] = [];
  /** new events since the last drain() */
  private events: DamageEvent[] = [];
  private flapStress = [0, 0];
  private flapStrength = [1, 1];
  private gearStress = 0;
  private flutter = 0;
  private flutterHits = 0;
  private ctlStress = { ail: 0, rud: 0 };
  private nzf = 1;
  private maxBentG = 0;

  constructor(private A: AircraftParams, private rnd: () => number = Math.random) { this.reset(); }

  reset() {
    this.flap = ['ok', 'ok']; this.gone.clear(); this.gearJammed = false;
    this.bent = 0; this.bentSide = this.rnd() < 0.5 ? -1 : 1; this.buffet = 0; this.breakup = null;
    this.warnings = []; this.events = [];
    this.flapStress = [0, 0]; this.flapStrength = [0.75 + this.rnd() * 0.5, 0.75 + this.rnd() * 0.5];
    this.gearStress = 0; this.flutter = 0; this.flutterHits = 0; this.ctlStress = { ail: 0, rud: 0 }; this.nzf = 1; this.maxBentG = 0;
  }

  get any() { return this.gone.size > 0 || this.flap.some((f) => f !== 'ok') || this.gearJammed || this.bent > 0 || !!this.breakup; }
  /** control effectiveness left after parts came off */
  get ail() { return (this.gone.has('ailL') ? 0 : 0.5) + (this.gone.has('ailR') ? 0 : 0.5); }
  get elev() { return this.gone.has('elevator') ? 0.18 : 1; }
  get rud() { return this.gone.has('rudder') ? 0.08 : 1; }
  /** filtered load factor (g) */
  get g() { return this.nzf; }

  drain() { const e = this.events; this.events = []; return e; }

  /** Short list of what is broken (panel / report). */
  summary(): string[] {
    const s: string[] = [];
    this.flap.forEach((f, i) => { if (f !== 'ok') s.push(`${SIDE[i]} flap ${f === 'gone' ? 'missing' : 'jammed'}`); });
    if (this.gone.has('ailL')) s.push('Left aileron missing');
    if (this.gone.has('ailR')) s.push('Right aileron missing');
    if (this.gone.has('elevator')) s.push('Elevator missing');
    if (this.gone.has('rudder')) s.push('Rudder missing');
    if (this.gearJammed) s.push('Gear doors gone, gear jammed down');
    if (this.bent > 0) s.push(`Wings bent (${this.maxBentG.toFixed(1)} g)`);
    return s;
  }

  private add(text: string, part?: Part, fatal = false) {
    if (part) this.gone.add(part);
    this.events.push({ text, part, fatal });
  }

  private breakUp(why: string) {
    if (this.breakup) return;
    this.breakup = why;
    this.add(why, 'wings', true);
  }

  /** Lose a random still-attached control surface (flutter / overstress). */
  private loseSurface(pool: Part[], why: string) {
    const left = pool.filter((p) => !this.gone.has(p));
    if (!left.length) return;
    const p = left[Math.floor(this.rnd() * left.length)];
    const name = { ailL: 'Left aileron', ailR: 'Right aileron', elevator: 'Elevator', rudder: 'Rudder' }[p as 'ailL'] ?? p;
    this.add(`${name} torn off – ${why}`, p);
  }

  update(dt: number, s: DamageInput) {
    if (this.breakup) return;
    const A = this.A, sp = A.speeds, lim = limitsOf(A);
    const ias = s.iasKt;
    this.warnings = [];
    this.buffet = 0;

    // ---- flaps beyond Vfe (T/O or full limit, per side), or pulled past the flaps-out g limit:
    //      buffet, then jam, then torn off ----
    const g = (this.nzf += (s.onGround ? 1 - this.nzf : (s.nz - this.nzf) * Math.min(1, dt / 0.12)));
    const nF = lim.nFlaps;
    let flapLim = Infinity, flapG = false;
    for (let i = 0; i < 2; i++) {
      if (this.flap[i] === 'gone' || s.flapFrac[i] < 0.04) { this.flapStress[i] = Math.max(0, this.flapStress[i] - dt * 0.2); continue; }
      const vfe = lim.vfe(s.flapDeg[i]);
      const exF = (ias - vfe) / vfe;
      const exG = !nF || s.onGround ? 0 : g > nF[0] ? (g - nF[0]) / nF[0] : g < nF[1] ? (nF[1] - g) / 2 : 0;
      if (exF > 0) flapLim = Math.min(flapLim, vfe);
      if (exG > 0) flapG = true;
      if (exF <= 0 && exG <= 0) continue;
      this.buffet = Math.max(this.buffet, Math.min(0.5, Math.max(exF, 0) * 3) * s.flapFrac[i]);
      const load = (0.15 + 0.85 * s.flapFrac[i]) / this.flapStrength[i]; // a barely-out flap carries little load
      const r = ((Math.max(0, exF - 0.04) / 0.08) ** 2 + (exG / 0.15) ** 2) * load;
      this.flapStress[i] += r * dt;
      const why = exF > 0 ? `flown at ${KT(ias)} kt with flaps ${Math.round(s.flapDeg[i])}° (Vfe ${vfe} kt)` : `pulled ${g.toFixed(1)} g with flaps out (limit ${nF![0]} g)`;
      if (this.flap[i] === 'ok' && this.flapStress[i] > 5) {
        this.flap[i] = 'jammed';
        this.add(`${SIDE[i]} flap jammed at ${Math.round(s.flapDeg[i])}° – ${why}`);
      }
      if (this.flapStress[i] > 12 || (exF > 0.4 && s.flapFrac[i] > 0.3)) {
        this.flap[i] = 'gone';
        this.add(`${SIDE[i]} flap torn off – ${why}`, i === 0 ? 'flapL' : 'flapR');
      }
    }
    if (flapLim < Infinity) this.warnings.push(`FLAP OVERSPEED – flaps up or slow below ${flapLim} kt`);
    if (flapG) this.warnings.push(`OVER-G WITH FLAPS ${g.toFixed(1)} g – limit ${nF![0]} g with flaps out`);

    // ---- retractable gear beyond Vle: doors torn off, gear jams down ----
    if (lim.vle && !this.gearJammed && s.gearPos > 0.05 && !s.onGround) {
      const exG = (ias - lim.vle) / lim.vle;
      if (exG > 0) {
        this.warnings.push(`GEAR OVERSPEED – gear up or slow below ${lim.vle} kt`);
        this.gearStress += (Math.max(0, exG - 0.04) / 0.08) ** 2 * dt;
        if (this.gearStress > 6) {
          this.gearJammed = true;
          this.add(`Gear doors torn off at ${KT(ias)} kt (Vle ${lim.vle} kt) – gear jammed down`, 'gearDoors');
        }
      }
    }

    // ---- beyond Vne: buffet, flutter takes control surfaces off, then the airframe ----
    const exV = (ias - sp.vne) / sp.vne;
    if (exV > -0.03) this.buffet = Math.max(this.buffet, Math.min(1, (exV + 0.03) / 0.12));
    if (exV > 0) {
      this.warnings.push(`OVERSPEED – above Vne ${sp.vne} kt! Power off, pull up gently`);
      this.flutter += (exV / 0.05) ** 2 * dt;
      if (this.flutter > 4 + this.flutterHits * 5 && this.flutterHits < 2) {
        this.flutterHits++;
        this.loseSurface(['ailL', 'ailR', 'ailL', 'ailR', 'elevator', 'rudder'], `flutter at ${KT(ias)} kt (Vne ${sp.vne} kt)`);
      }
      if (this.flutter > 14 || exV > 0.18) { this.breakUp(`In-flight breakup – flutter at ${KT(ias)} kt (Vne ${sp.vne} kt)`); return; }
    } else this.flutter = Math.max(0, this.flutter - dt * 0.3);

    // ---- full rudder / aileron above Va ----
    const exA = (ias - lim.va) / lim.va;
    if (exA > 0 && !s.onGround) {
      const rate = (exA / 0.15) ** 2;
      const big = (v: number) => Math.max(0, (Math.abs(v) - 0.8) / 0.2);
      const bA = big(s.aileron), bR = big(s.rudder);
      if (bA > 0 || bR > 0) this.warnings.push(`Full control deflection above Va ${lim.va} kt – be gentle`);
      this.ctlStress.ail += rate * bA * dt;
      this.ctlStress.rud += rate * bR * dt;
      if (this.ctlStress.ail > 3) { this.ctlStress.ail = -1e9; this.loseSurface([s.aileron > 0 ? 'ailL' : 'ailR'], `full aileron at ${KT(ias)} kt (Va ${lim.va} kt)`); }
      if (this.ctlStress.rud > 3) { this.ctlStress.rud = -1e9; this.loseSurface(['rudder'], `full rudder at ${KT(ias)} kt (Va ${lim.va} kt)`); }
    }

    // ---- load factor: limit load bends the wings, ultimate load (1.5 x limit) breaks them ----
    if (!s.onGround) {
      const [nP, nN] = lim.n;
      const over = g > nP ? (g - nP) / (0.5 * nP) : g < nN ? (g - nN) / (0.5 * nN) : 0;
      if (over > 0) {
        this.warnings.push(`OVER-G ${g.toFixed(1)} g – limit ${nP} / ${nN} g`);
        if (over >= 1) { this.breakUp(`In-flight breakup – wings failed at ${g.toFixed(1)} g (limit ${nP} g)`); return; }
        if (over > this.bent) {
          const first = this.bent === 0;
          this.bent = over; this.maxBentG = g;
          if (first) this.add(`Wings overstressed at ${g.toFixed(1)} g (limit ${g > 0 ? nP : nN} g) – permanently bent`);
        }
      }
    }
  }
}
