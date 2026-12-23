# Look test, 23 December 2026

Real models by artists and museum scans, in the light of the game. The gameplay did not change. Nothing of this is in the live game yet.

## What was tested
| Part | Letter | Model | Author | Licence | Triangles before | Triangles now | Size now |
|---|---|---|---|---|---|---|---|
| Sloth | A | [Dragon Head Cave](https://sketchfab.com/3d-models/74135f2b974c45718e7ff3c8e3c44836) | curichenkow | CC BY | 1.4k | 0.8k | 0.8 MB |
| Sloth | C | [Crocodile Head](https://sketchfab.com/3d-models/889ef0150eef4eee90616feb34deb53d), scan | jtuhtan | CC BY | 90k | 60k | 2.8 MB |
| Greed | A | [Mimic](https://sketchfab.com/3d-models/21efb58aa70947d18114ef20b8fbe72c) | golddog | CC BY | 115k | 75k | 4.3 MB |
| Greed | B | [Mimic](https://sketchfab.com/3d-models/daec1bc608d640598b94700067382ecd) | thecore37 | CC BY | 93k | 60k | 2.9 MB |
| Wrath | C | [Horned Helmet](https://threedscans.com/royal-armouries-museum/horned-helmet/) of 1512, scan | Three D Scans (Oliver Laric), helmet by Konrad Seusenhofer, Royal Armouries | free of copyright, says the maker of the scans | 2.3M | 70k | 2.9 MB |
| Wrath | B | [Demon Skull (Textured)](https://sketchfab.com/3d-models/0d80a357e2a4422883c6dc4b6095b7d3) | Cyril43 | CC BY | 149k | 70k | 4.7 MB |
| Envy | A | [Deep Sea Fish #3DSM4](https://sketchfab.com/3d-models/6ee4e67640794f7b8cecd10295ab2f55) | carlo-bergonzini | CC BY | 147k | 78k | 7.9 MB |
| Envy | B | [Anglerfish](https://sketchfab.com/3d-models/5e2f4b2d2e1a4613a008b6caaf40d50c) | Abby_Holzworth1 | CC BY | 84k | 60k | 2.7 MB |
| Pride | A | [Deer Thing](https://sketchfab.com/3d-models/29d688247080467e8d6f56f829077a3b) | shedmon | page shows none today, was CC BY | 52k | 45k | 3.4 MB |
| Pride | C | [elder dragon](https://sketchfab.com/3d-models/7e8d9fca2e8b4f35aa494d86a48d2e7c) | facerate | CC BY | 1.35M | 70k | 2.8 MB |
| Gluttony | A | [Pig Demon](https://sketchfab.com/3d-models/bba636efaee04b3ea988b2ae4487cfc1) | Lexinator117 | CC BY | 23k | 23k | 2.2 MB |
| Gluttony | C | [Screaming Mouth Sculpt](https://sketchfab.com/3d-models/49351fdbda3440d0999f6a590f2dd15b) | POLYCOSM | CC BY | 654k | 50k | 1.8 MB |
| Lust | A | [Arachne, Weaver of the Gods](https://sketchfab.com/3d-models/1eafa0bf9508469eb9553a763aebbdd9) | toomanydemons | CC BY | 3.0M | 80k | 4.3 MB |
| Lust | audience | [Veiled Vestal](https://sketchfab.com/3d-models/d4714df6a4a84e2ead5cf99abd5592c4), scan | light_heists, sculpture by Raffaele Monti | CC BY | 208k | 9k | 0.6 MB |
| You | 1 | [Knight (Final)](https://sketchfab.com/3d-models/6234171380f14c77b3d89efe973e9fab) | dangry | CC BY | 71k | 35k | 4.0 MB |
| You | 2 | MakeHuman body, Viking tunic, trousers and boots by Rehman Polanski, hood by Donitz | MakeHuman community | CC0 | 39k | 30k | 2.2 MB |
| Neri | | MakeHuman body, robe and hood by Donitz | MakeHuman community | CC0, boots by punkduck are CC BY | 51k | 15k | 2.5 MB |
| Valley | | [Snow Mountain](https://sketchfab.com/3d-models/e84a8e5edb2040c591be36350e2536f5) | hkp941111 | CC BY | 13k | 13k | 1.7 MB |
| Valley | | [Karelian Orthodox Chapel](https://sketchfab.com/3d-models/0dbc0ad6c0e5447cb817711f2167f76f) | andrea.notarstefano | CC BY | 110k | 40k | 4.5 MB |
| Valley | | [Snow Rocks](https://sketchfab.com/3d-models/b884fcae69bc44af9114e827ce680dbc), scan | insomnia333 | CC BY | 407k | 9k | 2.4 MB |
| Valley | | [Fir tree](https://sketchfab.com/3d-models/3f39aa5485e94477a36b435f7a1a8b54) | evolveduk | CC BY | 4k | 4k | not reduced |
| Valley | | [Mid Poly Dead Pine Tree](https://sketchfab.com/3d-models/84b73e8b6efb4ca7b47409c89689927a) | sujirour | CC BY | 6k | 6k | not reduced |

## Left out, and why
Checked on the page of each model on 23 December 2026.
- **One angery dragon boi**, **Snowy Mountain - Terrain**, **Arachne Animated** by Giru, **Gargoyle** by geoffreymarchal: tagged NoAI. Our rule is to leave those alone.
- **Arachne** in all versions with 47,129 triangles: built on a mesh that is licensed non-commercial. The big original by the same sculptor is CC BY, so we use that one and nothing else.
- **icy dragon**, **fire dragon**: no word about where they come from.
- **Boar Head photogrammetry**: standard licence today, not free any more.
- **Mimic Treasure Chest Monster Creature**, **Hooded Shadow Assassin**, **The Hooded Wanderer** and similar: made by an AI generator, or they look like it.
- **Bomarzo**: no scan with a free licence found.

## How a model gets ready (`tools/look`)
1. `sculpt.py`: a big sculpture becomes about 70k triangles, and the lost detail goes into one 2K normal map.
2. `textured.py`: a model with up to 16 textures becomes one mesh with one 2K set of maps.
3. `cav.py`: writes into every point how hidden it is, how sharp the edge is, and which part it belongs to.
4. `own()` in `look.ts`: one surface for all of them, with our dirt in the corners, our worn edges, our frost and our snow.
5. `person.py`: you and Neri from the MakeHuman generator. Only face, neck and hands exist, everything under the clothes is deleted.

## Not done yet
- The test scene draws 2.2 to 2.8 million triangles, shadows included. The budget on High is 1 million. Firs, ground and far heads still need their lighter versions.
- Speed was not measured. These are still pictures.
- KTX2, three detail levels, loose jaws and the movements come after the choice.
