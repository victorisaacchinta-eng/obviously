// Brings in the files that may be used inside the game but not handed out in a public repo: Mixamo characters and movements (tools/models.json).
// They live in a private GitHub repo. MODELS_TOKEN is a read-only key for that one repo, and only the build ever sees it.
// Without the key the game still builds, with grey stand-ins.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
const repo = process.env.MODELS_REPO ?? 'victorisaacchinta-eng/obviously-models', token = process.env.MODELS_TOKEN, list = JSON.parse(readFileSync('tools/models.json', 'utf8'))
let have = list.every((f) => existsSync(`public/m/${f}`))
if (token) {
  for (const f of list) {
    const r = await fetch(`https://api.github.com/repos/${repo}/contents/m/${encodeURIComponent(f)}`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github.raw+json', 'user-agent': 'obviously-build', 'x-github-api-version': '2022-11-28' } })
    if (!r.ok) throw new Error(`${f} did not come from the private repo: ${r.status}. Has the key run out?`) // better no new version than one without its people
    const b = Buffer.from(await r.arrayBuffer()); writeFileSync(`public/m/${f}`, b); console.log(f, b.length)
  }
  have = true
} else if (!have) console.log('No key for the private models. Grey stand-ins are used.')
writeFileSync('.env.production.local', `VITE_MODELS=${have ? 1 : 0}\n`)
