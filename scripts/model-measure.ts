// Dev tool: measure FlightGear models in sim body coordinates (x right, y up, z aft) – no offset.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { parseAC, buildAC } from '../src/models/ac3d';
const file = process.argv[2], filter = process.argv[3] ? new RegExp(process.argv[3], 'i') : null;
const g = buildAC(parseAC(readFileSync(file, 'utf8')), { textures: () => null, offset: new THREE.Vector3() });
const all = new THREE.Box3();
const rows: [string, THREE.Box3][] = [];
g.children.forEach((m) => { const b = new THREE.Box3().setFromObject(m); all.union(b); rows.push([m.name, b]); });
const f = (v: THREE.Vector3) => `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`;
console.log('objects', rows.length, 'bbox', f(all.min), f(all.max));
for (const [n, b] of rows) if (!filter || filter.test(n)) console.log(n.padEnd(28), f(b.min), f(b.max));
