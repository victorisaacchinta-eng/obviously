import * as THREE from 'three'
import { Stage, loadModels, Figure, carved, stoneMat, glow, type Game } from './engine'
import { LOOKS, buildShore, buildSloth, buildGreed, buildWrath } from './sets'
const q = new URLSearchParams(location.search), which = (q.get('s') ?? 'shore') as keyof typeof LOOKS, x = Number(q.get('x') ?? 12)
class P extends Stage { tick() {} }
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('stage') as HTMLCanvasElement, antialias: true })
renderer.setSize(innerWidth, innerHeight, false); renderer.toneMapping = THREE.ACESFilmicToneMapping
await loadModels(() => {})
const g = { renderer, cam: new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 400), input: { held: () => false, tapped: () => false }, sound: { play() {} }, ui: {}, shake: 0, time: 0, calm: false } as unknown as Game
const s = new P(g, LOOKS[which])
if (which === 'shore') buildShore(s); if (which === 'sloth') { buildSloth(s); const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.6, 1.1), stoneMat(0x2b333d)); m.position.set(x + 4.2, 1.8, 0); s.scene.add(m); const t = carved('Read every question once', 2.4, 2.6); t.position.set(x + 4.2, 1.9, 0.57); s.scene.add(t) }
if (which === 'greed') { const r = buildGreed(s); for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.55, 3.2), stoneMat(0x3a270c)); m.position.set(i * 4, -0.28, 0); s.scene.add(m) } for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 18), r.gold); c.rotation.x = Math.PI / 2; c.position.set(x + 2 + i * 0.8, 1.2 + Math.sin(i / 5 * 3.1), 0); s.scene.add(c) } const f = new Figure({ cloak: 0x4a4038, bronze: 0x8c6a3f, flame: 0xffb25b, blade: false, lamp: false }); f.root.scale.setScalar(0.62); f.root.position.set(x - 4, 0, 0); s.scene.add(f.root) }
if (which === 'wrath') { buildWrath(s); for (const d of [3.2, 5.2]) { const f = new Figure({ cloak: 0x0c0505, bronze: 0x1a0a08, flame: null, eyes: 0xff5a2a, lamp: false }); f.face = -1; for (let i = 0; i < 40; i++) f.animate(0.05, 1.5); f.root.position.set(x + d, 0, 0); s.scene.add(f.root) } }
if (q.get('close')) { s.dist = 5; s.camY = 0.9 }
s.player.x = x; s.camX = x + 2.8; if (q.get('close')) s.camX = x + 0.2; s.player.vx = 4
for (let i = 0; i < 30; i++) { s.update(0.033); if (q.get('close')) s.camX = x + 0.2 }
s.render(); s.render(); document.title = 'ready'; void glow
