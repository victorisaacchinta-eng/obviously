// Writes the credits part of README.md from shared/credits.json, so the game and the README always say the same.
// Run it after changing the json: node tools/credits.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const C = JSON.parse(readFileSync('shared/credits.json', 'utf8')), md = readFileSync('README.md', 'utf8')
const site = (u) => new URL(u).hostname.replace(/^www\./, '') + (/github/.test(u) ? new URL(u).pathname : '')
const row = (r) => `| ${r.role} | ${r.names.join(', ')} | ${[r.note, r.terms && `${r.terms}.`].filter(Boolean).join(' ')} | ${(r.links ?? []).map((u) => `[${site(u)}](${u})`).join('<br>')} |`
const out = [`${C.byline}: ${C.by}.`, '', '| What | Who or what | How | Where |', '|---|---|---|---|', ...C.rows.filter((r) => !r.hidden).map(row), '', `**${C.leans.role}** ${C.leans.names.slice(0, -1).join(', ')} and ${C.leans.names.at(-1)}. ${C.leans.note}`].join('\n')
const a = '<!-- credits: made by tools/credits.mjs -->', b = '<!-- /credits -->'
if (!md.includes(a) || !md.includes(b)) throw new Error('README.md has lost its credits markers')
writeFileSync('README.md', md.slice(0, md.indexOf(a) + a.length) + '\n\n' + out + '\n\n' + md.slice(md.indexOf(b)))
