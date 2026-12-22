import * as THREE from 'three'
import { Motes, glow, place, rand, stoneMat, type Stage, type StageLook } from './engine'

export const LOOKS: Record<'shore' | 'sloth' | 'greed' | 'wrath' | 'self', StageLook> = {
  shore: { sky: { top: 0x0a0e16, mid: 0x28303c, low: 0x7d5a44, sun: 0xffa868, sunX: 0.66, sunY: 0.2, sunSize: 0.0, sunPower: 0.75 }, fog: 0x4a4342, density: 0.0125, key: 0xffb98a, keyPower: 2.6, fill: 0x5a6a80, fillPower: 0.55, ground: 0x0a0a0d },
  sloth: { sky: { top: 0x3a4a5e, mid: 0x8496a8, low: 0xc3cfd8, sun: 0xe6eef6, sunX: 0.62, sunY: 0.56, sunSize: 0.055, sunPower: 0.5 }, fog: 0x9aabba, density: 0.0135, key: 0xdfeaf6, keyPower: 2.4, fill: 0x8ea3b8, fillPower: 0.75, ground: 0x1c232c },
  greed: { sky: { top: 0x3a2208, mid: 0xa86a1c, low: 0xf0b854, sun: 0xffe2a0, sunX: 0.5, sunY: 0.5, sunSize: 0.12, sunPower: 0.8 }, fog: 0xc08a34, density: 0.0115, key: 0xffdf9a, keyPower: 3.4, fill: 0xc08a40, fillPower: 0.55, ground: 0x1e1408 },
  wrath: { sky: { top: 0x120404, mid: 0x5c140c, low: 0xd8481c, sun: 0xff7a3a, sunX: 0.36, sunY: 0.24, sunSize: 0.0, sunPower: 1.0 }, fog: 0x6e1c10, density: 0.0125, key: 0xff6a34, keyPower: 3.2, fill: 0x70281c, fillPower: 0.55, ground: 0x140605 },
  self: { sky: { top: 0x04060a, mid: 0x0b1018, low: 0x1c2632, sun: 0x9fb4cc, sunX: 0.5, sunY: 0.36, sunSize: 0.0, sunPower: 0.32 }, fog: 0x121a24, density: 0.012, key: 0xb8cce0, keyPower: 2.0, fill: 0x33404f, fillPower: 0.6, ground: 0x05070a },
}

const hands = (s: Stage, mat: THREE.Material, xs: number[]) =>
  xs.map((x, i) => { const m = place(s.scene, `hand${i % 3}`, mat, x, -0.35, -1.5, 0.78, rand(-0.5, 0.5)); m.rotation.z = rand(-0.16, 0.16); return m })

export function buildShore(s: Stage) {
  s.path(-20, 60, 0x17171a)
  const st = stoneMat(0x33302f), far = stoneMat(0x2b2b30)
  for (let i = 0; i < 7; i++) place(s.scene, 'gate', i ? far : st, 34 + i * 9.5, -0.3, -9 - i * 13, 1.0 + i * 0.13, -0.32)
  for (let i = 0; i < 5; i++) place(s.scene, 'bay', far, -16 + i * 22, -6 - i, -34 - i * 14, 1.5 + i * 0.25, 0.3)
  s.mist(0x9a7660, -20, 100, [[-12, 0, 22, 0.16], [-30, 1, 34, 0.22], [-62, 3, 60, 0.3]])
  for (let i = 0; i < 46; i++) { const m = place(s.scene, `hand${i % 3}`, far, rand(-14, 60), -0.5, rand(-22, -3), rand(0.8, 1.8), rand(-1, 1)); m.rotation.z = rand(-0.25, 0.25) }
  s.addMotes(new Motes(150, 0xb8a496, 0.14, [0.7, -0.35, 0], [40, 16, 24], false))
  return hands(s, st, [9, 15])
}

export function buildSloth(s: Stage) {
  s.path(-20, 130, 0xb4c0ca)
  const near = stoneMat(0x39434f), mid = stoneMat(0x4a5663), far = stoneMat(0x5a6876), snow = stoneMat(0xdfe8ef, { flatShading: false })
  for (let i = 0; i < 12; i++) if (i % 3 !== 2) place(s.scene, 'bay', near, -14 + i * 11.6, -4.6, -11, 1.05, 0)
  for (let i = 0; i < 9; i++) if (i % 2) place(s.scene, 'bay', mid, -24 + i * 21, -6, -34, 1.5, 0.15)
  for (const [x, k] of [[-20, 2.2], [112, 2.6]]) place(s.scene, 'gate', far, x, -8, -66, k, 0.2)
  // drifts against the arches
  for (let i = 0; i < 30; i++) { const g = new THREE.SphereGeometry(1, 14, 8), m = new THREE.Mesh(g, snow); m.position.set(-16 + i * 5 + rand(-1, 1), -1.1, rand(-8, -4)); m.scale.set(rand(3, 5.5), rand(1.4, 2.7), rand(1.6, 3)); s.scene.add(m) }
  // frozen banners
  for (let i = 0; i < 9; i++) {
    const g = new THREE.PlaneGeometry(1.5, 6, 6, 16), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getY(k) * 1.3 + i) * 0.28 * (0.5 - p.getY(k) / 6))
    for (let k = 0; k < p.count; k++) if (p.getY(k) < -2.7) p.setY(k, p.getY(k) + Math.abs(Math.sin(p.getX(k) * 5 + i)) * 0.8)
    g.computeVertexNormals(); const m = new THREE.Mesh(g, stoneMat(0x41333a, { flatShading: false })); m.position.set(-8.2 + i * 11.6, 8.4, -9.4); s.scene.add(m)
  }
  const giant = place(s.scene, 'dormis', stoneMat(0x71808f, { flatShading: false }), 46, -3, -92, 1.35, 0)
  s.mist(0xc8d4de, -20, 130, [[-6, -0.4, 14, 0.2], [-20, 1, 30, 0.3], [-52, 2, 52, 0.42]]); s.rays(0xdfeaf6, [2, 25, 37, 60, 72, 95], -9, 0.13)
  s.addMotes(new Motes(520, 0xffffff, 0.13, [-2.3, -1.3, 0], [44, 20, 26], false))
  return { giant, hands: hands(s, near, [20, 32, 44, 56]) }
}

export function buildGreed(s: Stage) {
  const near = stoneMat(0x4a3210), mid = stoneMat(0x6e4a18), far = stoneMat(0x8a6024), gold = stoneMat(0xe0a63a, { metalness: 0.7, roughness: 0.38 })
  for (let i = 0; i < 12; i++) place(s.scene, 'column', near, -16 + i * 13, -22, -9, 1.15)
  for (let i = 0; i < 16; i++) { const x = -40 + i * 12; if (Math.abs(x - 44) > 15) place(s.scene, 'column', mid, x, -20, -32 - (i % 2) * 8, 1.7) }
  for (let i = 0; i < 12; i++) { const x = -50 + i * 18; if (Math.abs(x - 44) > 20) place(s.scene, 'bay', far, x, -18, -66, 2.1) }
  const king = place(s.scene, 'aurex', stoneMat(0xa8752a, { metalness: 0.35, roughness: 0.6 }), 44, -30, -74, 1.55, 0)
  // rose windows hanging like coins
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.18, 6, 28), gold), g = new THREE.Group(); g.add(m); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.4, 0.12), gold); b.rotation.z = (k * Math.PI) / 6; g.add(b) } g.position.set(-9.5 + i * 13, 13.2, -10); g.scale.setScalar(0.8); s.scene.add(g) }
  s.mist(0xffc860, -30, 130, [[-14, -9, 30, 0.3], [-42, -10, 56, 0.4], [-3, -12, 26, 0.35]]); s.rays(0xffe0a0, [10, 23, 36, 49, 62, 75], -7, 0.16)
  s.addMotes(new Motes(420, 0xffd27a, 0.12, [0.3, -0.9, 0], [42, 20, 24]))
  return { king, gold, hands: hands(s, near, [21, 37, 53, 69]) }
}

export function buildWrath(s: Stage) {
  s.path(-20, 110, 0x1c0d0b)
  const near = stoneMat(0x241411), mid = stoneMat(0x361711), far = stoneMat(0x4c1d14)
  for (let i = 0; i < 9; i++) { const m = place(s.scene, 'sword', near, -8 + i * 13 + rand(-2, 2), -4, -7 - (i % 3) * 3, 0.62 + (i % 3) * 0.16, rand(-0.5, 0.5)); m.rotation.z = rand(-0.36, 0.36) }
  for (let i = 0; i < 12; i++) { const m = place(s.scene, 'sword', mid, -20 + i * 13 + rand(-4, 4), -6, -30 - (i % 4) * 6, rand(1, 1.5), rand(-0.6, 0.6)); m.rotation.z = rand(-0.4, 0.4) }
  for (let i = 0; i < 6; i++) if (i !== 2) place(s.scene, 'wall', mid, i * 22 - 6, -3.5, -22 - (i % 2) * 7, 0.9, rand(-0.12, 0.12))
  for (let i = 0; i < 5; i++) place(s.scene, 'bay', far, -10 + i * 28, -8, -58, 1.7, rand(-0.1, 0.1))
  const armour = place(s.scene, 'irath', stoneMat(0x2c0f0b), 46, -12, -60, 1.02)
  const fires: THREE.Sprite[] = []
  for (const [x, y, z] of [[46, 20.4, -57], [44.9, 20.4, -57], [47.1, 20.4, -57]] as const) { const f = glow(0xff7a34, x === 46 ? 13 : 2.6, x === 46 ? 0.55 : 1); f.position.set(x, y, z); s.scene.add(f); fires.push(f) }
  for (let i = 0; i < 9; i++) { const f = glow(0xff5a20, rand(5, 11), 0.42); f.position.set(-6 + i * 12, rand(0, 0.8), rand(-24, -12)); s.scene.add(f); fires.push(f) }
  s.mist(0xc23a18, -20, 110, [[-9, -0.5, 20, 0.26], [-28, 1, 36, 0.36], [-52, 3, 54, 0.4]])
  s.addMotes(new Motes(320, 0xff7a34, 0.13, [1.4, 1.7, 0], [42, 20, 24])); s.addMotes(new Motes(120, 0x180808, 0.2, [0.9, 0.5, 0], [42, 20, 18], false))
  return { armour, fires, hands: hands(s, near, [12, 25, 39, 53]) }
}
