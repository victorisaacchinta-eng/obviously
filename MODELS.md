# Models

Every 3D model in the game, where it comes from, and under which licence. I checked the licence of each one on its own page on 23 December 2026.

## From Poly Haven

All of these are CC0 (public domain).

| Model | By | Used for | Page |
|---|---|---|---|
| Brass Diya Lantern | Bhargav Kubal | the lamps | https://polyhaven.com/a/brass_diya_lantern |
| Brass Goblets | Tina | the treasure | https://polyhaven.com/a/brass_goblets |
| Coastal Cliff 02 | Rob Tuytel | in the folder, not used at the moment | https://polyhaven.com/a/coastal_cliff_02 |
| Dead Tree Trunk 02 | Jenelle van Heerden, Rico Cilliers | dead trees | https://polyhaven.com/a/dead_tree_trunk_02 |
| Gothic Statue | Benny Weimer | statues | https://polyhaven.com/a/gothic_statue |
| Kite Shield | Ulan Cabanilla | the battlefield | https://polyhaven.com/a/kite_shield |
| Large Castle Door | Tina | in the folder, not used at the moment | https://polyhaven.com/a/large_castle_door |
| Lion Head | Tina | the gate on the battlefield | https://polyhaven.com/a/lion_head |
| Marble Bust 01 | Rico Cilliers | the stone face | https://polyhaven.com/a/marble_bust_01 |
| Moon Rock 01 | Dario Barresi, Greg Zaal, Jenelle van Heerden, Rico Cilliers | rocks | https://polyhaven.com/a/moon_rock_01 |
| Moon Rock 03 | Greg Zaal, Jenelle van Heerden, Rico Cilliers | rocks | https://polyhaven.com/a/moon_rock_03 |
| Treasure Chest | Rico Cilliers | the treasure | https://polyhaven.com/a/treasure_chest |

I made them smaller for the browser. The shapes are theirs.

## From Adobe Mixamo

| File | What it is |
|---|---|
| `public/m/body.glb` | The skeleton, Mixamo's Xbot, from the three.js examples |
| `public/m/moves.bin` | Movements: walking, sword moves, hits, falls |

Under Adobe's own terms: they may be used inside a game, and they may not be passed on as files. Please do not take them out of the game. New Mixamo files for the dragon version are not in this repository. They are loaded from a private place when the game is built, and without them the game uses simple stand-ins.

## Made with an AI model

| File | What it is |
|---|---|
| `public/m/hero.glb` | The armour under the cloak. Shape made with Tencent Hunyuan3D-2, after a picture by Google Gemini. Tencent Hunyuan 3D 2.0 Community Licence, which does not apply in the EU, the UK and South Korea |

## Built by scripts in this repository

| File | Script |
|---|---|
| `public/m/kit.glb`: arches, columns, the sword, the stones, the coins, the hood | `tools/kit.py` |
| The seven heads on the skyline | `tools/dragon/heads.py` and `tools/dragon/skyline.py` |
| The hill, the church, the pines, the house, the snow wave | `src/dragon.ts` and `src/home.ts` |
