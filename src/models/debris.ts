// Parts that break off the aircraft: the meshes are cloned into a loose piece that keeps the
// aircraft's velocity, is slowed hard by the airflow (so it falls behind) and tumbles to the
// ground. The originals are hidden (scale 0, so per-frame visibility toggles can't bring them
// back) until restore().
import * as THREE from 'three';

interface Piece { obj: THREE.Group; vel: THREE.Vector3; axis: THREE.Vector3; spin: number; drag: number; resting: number }

const box = new THREE.Box3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();

export class Debris {
  private pieces: Piece[] = [];
  private hidden: THREE.Object3D[] = [];

  constructor(private scene: THREE.Object3D, private heightAt: (x: number, z: number) => number) {}

  /** Break `meshes` off as one piece. `vel` = aircraft velocity (world m/s); heavy pieces keep it longer. */
  breakOff(meshes: THREE.Object3D[], vel: THREE.Vector3, heavy = false) {
    if (!meshes.length) return;
    box.makeEmpty();
    for (const m of meshes) { m.updateWorldMatrix(true, true); box.expandByObject(m); }
    const g = new THREE.Group();
    box.getCenter(g.position);
    const inv = new THREE.Matrix4().makeTranslation(-g.position.x, -g.position.y, -g.position.z);
    for (const m of meshes) {
      const c = m.clone();
      m4.multiplyMatrices(inv, m.matrixWorld).decompose(c.position, c.quaternion, c.scale);
      c.castShadow = true;
      g.add(c);
      if (!m.userData.debrisScale) m.userData.debrisScale = m.scale.clone();
      m.scale.setScalar(0);
      this.hidden.push(m);
    }
    this.scene.add(g);
    const kick = new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4);
    this.pieces.push({
      obj: g, vel: vel.clone().add(kick), axis: new THREE.Vector3().randomDirection(),
      spin: (heavy ? 2 : 6) + Math.random() * (heavy ? 2 : 8), drag: heavy ? 0.08 : 0.6, resting: 0,
    });
    if (this.pieces.length > 24) this.dispose(this.pieces.shift()!);
  }

  update(dt: number) {
    for (const p of this.pieces) {
      const o = p.obj;
      const g = this.heightAt(o.position.x, o.position.z);
      if (p.resting > 0) { p.resting += dt; continue; }
      p.vel.y -= 9.81 * dt;
      p.vel.multiplyScalar(Math.exp(-p.drag * dt)); // light parts: speed bleeds off fast
      o.position.addScaledVector(p.vel, dt);
      o.quaternion.premultiply(q.setFromAxisAngle(p.axis, p.spin * dt));
      if (o.position.y < g + 0.3) { o.position.y = g + 0.3; p.resting = dt; }
    }
  }

  /** Remove all pieces and put the hidden parts back on the aircraft. */
  restore() {
    this.pieces.forEach((p) => this.dispose(p));
    this.pieces = [];
    for (const m of this.hidden) if (m.userData.debrisScale) m.scale.copy(m.userData.debrisScale);
    this.hidden = [];
  }

  private dispose(p: Piece) { this.scene.remove(p.obj); }
}
