import * as THREE from 'three'
import { Figure } from './figure.js'
import { view } from './engine.js'

/** The people who sat down for five minutes. Real people, on a log, with snow on their shoulders. They hold still until the hill is awake, so they cost nothing but their picture. */
export class Resters {
  private y0: number[] = []; private up: number[] = []; private to: number[] = []; private sh: boolean[] = []
  private constructor(public figs: Figure[]) { this.figs.forEach((f) => { this.y0.push(f.pos.y); this.up.push(0); this.to.push(0) }) }
  static async make(scene: THREE.Scene, spots: readonly (readonly [number, number, number, number])[]) {
    const TINT = ['#46505c', '#4d4136', '#3c463f', '#54433f', '#444450'], figs: Figure[] = []
    for (const [i, [x, y, z, yaw]] of spots.entries()) {
      const f = await new Figure({ who: 'you', cloak: TINT[i % 5], lamp: null, snowy: true }).build(); f.add(scene); f.place(x, y, z, yaw); f.sit = 1; f.seat = 0.36; f.lean = 0.35 + (i % 3) * 0.12; f.floor = f.ground = y; f.look2 = (i % 2 ? 1 : -1) * 0.12; f.freeze(110); f.root.userData.moves = f.world.userData.moves = true; figs.push(f)
    } return new Resters(figs)
  }
  stand(i: number) { this.to[i] = 1; this.figs[i].frozen = false }
  /** y: how high the ground is here now. It breathes. */
  tick(dt: number, time: number, y: (x: number, z: number) => number) {
    this.figs.forEach((f, i) => {
      const d = Math.hypot(f.pos.x - view.eye.x, f.pos.z - view.eye.z), on = d < (view.near > 11 ? 38 : view.near > 9 ? 26 : 18), g = y(f.pos.x, f.pos.z), sh = d < 15; f.root.visible = f.world.visible = on; if (!on) return
      if (sh !== this.sh[i]) { this.sh[i] = sh; for (const o of [f.root, f.world]) o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.userData.cs ??= m.castShadow; m.castShadow = sh && (m.userData.cs as boolean) } }) }
      if (f.frozen) { const dy = g - this.y0[i]; f.root.position.y = this.y0[i] + dy; f.world.position.y = dy; return }
      f.world.position.y = 0; f.pos.y = f.floor = f.ground = g; this.up[i] += (this.to[i] - this.up[i]) * (1 - Math.exp(-1.3 * dt)); f.sit = 1 - this.up[i]; f.update(dt, time)
    })
  }
}
