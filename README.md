# The Sevenfold

<a href="https://obviously.live"><img src="docs/media/title.jpg" alt="The title of the game carved into a stone wall. Seven lamps hang on iron hooks below it. The eighth hook is empty." width="100%"></a>

**[Play it at obviously.live](https://obviously.live)** (Chrome, Edge or Safari on a laptop, headphones on)

Everyone in this city kept saying "later", and the sun stopped. You carry the last lamp. Beat three excuses, bring the morning back, and face the one who makes them: obviously, you.

<img src="docs/media/walk.gif" alt="The keeper walks along the shore with his lamp, towards the gate of the city" width="100%">

Built solo by Victor Isaac for Larpathon, 22 December 2026.

**There is a new version of the whole story at [obviously.live/?next](https://obviously.live/?next).** I made it after the deadline, so please judge the game above, not this one. You say "five minutes" to your little sister, and a dragon with seven heads takes her and the sun. Each head is one of the seven sins, and it falls when you stop doing what it wants.

<img src="docs/media/next.jpg" alt="Nine moments from the new version: the hill opens an eye, two burning skulls, black ice, a marble dragon, a feast in a belly, a theatre full of people, the run down the back of the dragon, the rings in its chest, and the sunrise" width="100%">

## The real problem

This week I was in a holiday mood. I got lazy, I kept putting my college work off, and then I had to catch up on a lot of it at once. The game turns that into rules you can feel: say "Later" and the thing you skipped comes back heavier.

## What it does

A stone blocks the road, and it asks "What is one thing you keep putting off?". You pick an answer or type your own, the words burn themselves into the stone, and it breaks only one small step at a time. Somebody was shut in behind it.

<img src="docs/media/stone.gif" alt="A small first step burns itself into the stone, and one blow breaks it" width="100%">

Then you walk. A line at the top always says what to do now and how many excuses are beaten, and every place that matters carries its name. Behind each door you also see what the keeper did on the night he let his lamp go out, and one more piece of the mask lands on his face. Then the game says in one line what you did in there and what it means.

<img src="docs/media/memory.jpg" alt="Behind the door of Later: he sat down in the snow for five minutes. His lamp is out, the snow covers him, and the child beside him says: It is five minutes now" width="100%">


A full run asks four questions: one at the start, and one for each excuse at the last guard. Each one says why it is asked.

| Place | What you do | What it is about |
|---|---|---|
| The shore | Break the stone with your own words on it, or walk past it and meet it again, bigger. Light the lamps of the people who sat down to wait. At the gate a man in a mask puts out every light, and you learn to stop his sword. | The first step |
| The Crossing | The masked man goes down the well and pulls it shut. Three doors keep it shut, in any order. | The three excuses he made that night |
| The Unrisen Nave (Sloth) | Break your five stones. The ones you leave for later come back bigger. | "Later" |
| The Counting House (Greed) | The first pile you take gives all the gold here its name: hours of games, scrolling or videos. It makes you slow and breaks the bridge, and a child is behind you. | "I wanted something else more" |
| The Won Field (Wrath) | Every angry man carries a name you blame, like My teacher or My phone. Hit one and there are two. Hold up your lamp and they burn out. The last one has your face. | "It is their fault" |
| The Still Water | The last guard waits here. No one has ever got past him. | You |

<table>
<tr>
<td width="50%"><img src="docs/media/shore.jpg" alt="The shore, with ruined arches in the sea and a lit gate far ahead"><br><b>The shore</b></td>
<td width="50%"><img src="docs/media/crossing.jpg" alt="The Crossing, a hall with a well in the middle, a lit gate, and a woman with a lamp"><br><b>The Crossing</b></td>
</tr>
<tr>
<td><img src="docs/media/nave.jpg" alt="The Unrisen Nave, a tall church with snow on the floor. Light falls on a stone that says: Read the first page"><br><b>The Unrisen Nave</b> (Sloth)</td>
<td><img src="docs/media/counting.jpg" alt="The Counting House, a long bridge in golden light with three piles of gold on it, named Games, Scrolling and Videos"><br><b>The Counting House</b> (Greed)</td>
</tr>
<tr>
<td><img src="docs/media/field.jpg" alt="The Won Field, a red battlefield. Two burning men come closer, with My phone and My friends written over their heads"><br><b>The Won Field</b> (Wrath)</td>
<td><img src="docs/media/water.jpg" alt="The Still Water, dark water that mirrors the arches, with one light in it"><br><b>The Still Water</b></td>
</tr>
</table>

In the Won Field one man becomes two when you hit him. The light is what ends it:

<img src="docs/media/anger.gif" alt="One blow splits an angry man in two. Then the player holds up the lamp and they burn out" width="100%">

Envy, Pride, Gluttony, Lust and one who "only obeyed" are keepers you can find and talk to off the main path. They ask you questions, and what you answer comes back at the end.

**Controls:** WASD or arrows to walk, Shift to run, mouse to look, left click to hit, right click to block, E to talk and help. When E does something, the game says what, right where you are looking. Any key skips a scene. Esc opens the menu: mouse speed, volume, subtitle size, less motion. The game saves by itself in your browser, so you can close the tab and continue later. It is made for a laptop or desktop.

## Best way to play

| | Minimum | Recommended |
|---|---|---|
| **Computer** | being tested | A laptop like the one I measured on: a MacBook with an Apple M4 |
| **Speed** | being tested | On that MacBook one picture took 9.8 to 11.3 ms on High and 2.2 to 3.3 ms on Low, at 2205 x 1203. 60 pictures a second leave 16.7 ms for each, and it held 60 on High in a fight and in a story scene. |
| **Browser** | A browser with WebGL 2 | Chrome on that MacBook, with graphics acceleration on |
| **Also** | A keyboard and a mouse or trackpad | Headphones, and about 20 minutes |

The game measures your laptop on the title screen and picks a level. You can change it with Esc, under Graphics.

## The twist

<details>
<summary><b>Spoiler. Play it first, then open this.</b></summary>

<br>

You cannot win the last fight by fighting. The Other wears a white mask, and a piece of it only breaks when you say plainly what *you* did, without handing it to anyone else. You can pick your answer or write it. Two of the four choices are honest and two are one more excuse, and the game does not say which. If you are not ready, you can leave the mask on and still finish, and the end screen will say so. Underneath is the same iron face you have been wearing. You do not kill him. You give him your lamp.

</details>

## The AI mode

AI has three jobs, all in [`api/oracle.ts`](api/oracle.ts):

1. **stones**: turn the thing you keep putting off into five small steps, and write the answers you can choose from at the end, about your thing
2. **voice**: let The Other defend each excuse, using what you put off and what you did behind that door
3. **read**: when you write your own answer, read it and report whether it answers the question, and whether you named it, owned it, or blamed someone

<img src="docs/media/typed.gif" alt="My maths homework is typed into the box, and the words burn into the stone" width="100%">

**The AI reads. The code decides.** The model never decides whether the mask breaks. It returns a reading, and [`shared/rules.ts`](shared/rules.ts) applies the rule.

<img src="docs/media/rule.svg" alt="Your words, then the model reads, then the code checks, then the rule decides" width="100%">

If a model is slow or down, the next one answers: Claude Sonnet 5.6, then Claude Haiku 5.5, then the free `openai/gpt-oss-120b` on Groq. If all of them are down, written lines and a plain-text reader take over, so the game can always be finished.

## Scoring

There is no number. The game keeps a ledger: who you helped on the shore and who you passed, which stones you put off, what you carried, how often you struck. The end screen shows each excuse, what you did behind its door, and what you finally admitted.

## How the questions are checked

- The questions and keeper lines are written by me and fixed in the repo ([`shared/picks.ts`](shared/picks.ts)). The AI writes only the choices under them, and code checks each one: an "honest" choice has to start with "I" and blame nobody, or a written one is used in its place.
- Random, copied or off-topic text never counts as an honest answer. The game asks again in simpler words, with an example, and there is always a way on.
- When the AI points at your words, they only count if you really typed them.
- Every AI answer must match a strict schema and pass my own check, or the next provider is asked.
- If something you write sounds like you may be in danger, the character is dropped and the game says so plainly. This runs before the model and again after it.
- `npm test` checks the rule for breaking the mask, the quote check, the reader used without AI, the check for random text, the check on the choices, the safety check, and that every keeper line has a recorded voice.
- During the build, an automated player walked the game with the AI switched off to find places where a path gets stuck.

## Under the hood

<img src="docs/media/picture.svg" alt="How one picture is made: cloak, people, crowd, water and walls go into one picture, which then gets shade, light shafts, glow, blur and a film curve" width="100%">

The game has one runtime dependency, Three.js. The rest is in [`src`](src):

- **The picture.** Everything is first drawn with the full range of light. Then my own passes add shade in the corners, shafts of light, glow in 6 sizes, a blurred background, an ACES film curve and a little grain ([`engine.ts`](src/engine.ts)).
- **The cloak** is a sheet of 840 points held together by threads. Wind pulls it, and it slides over the shoulders, arms and legs instead of cutting through ([`figure.ts`](src/figure.ts)).

  <img src="docs/media/cloak.gif" alt="The keeper runs along the shore and his cloak streams out behind him" width="60%">

- **The walls** are not boxes placed by hand. Every triangle of a place is drawn into a grid of 12.5 cm squares, and each square knows how far the nearest wall is. A second map does the same for the camera ([`walls.ts`](src/walls.ts)).
- **The crowd on the shore** is posed once with real cloth, baked into one mesh and drawn together. People far away use a lighter version ([`sets.ts`](src/sets.ts)).
- **Movement.** 20 motion capture clips are packed into one 158 KB file.
- **The water** mirrors the sky and foams where it gets shallow.
- **Speed.** There are 7 levels of detail behind Low, Medium and High. The game moves between them while you play if it has to, and goes back when a lower level does not help.

## Run it

```bash
npm install
npm run dev      # the game, with written lines in place of AI
npm test
npm run build
```

The AI jobs run as a Vercel function and need `ANTHROPIC_API_KEY` and/or `GROQ_API_KEY`.

## Credits

<table>
<tr>
<td width="50%"><img src="docs/media/credits_road.jpg" alt="The end credits, on standing stones beside the road home"></td>
<td width="50%"><img src="docs/media/credits_names.jpg" alt="The last two stones before the gate: The Other, and You"></td>
</tr>
</table>

The names are in the game too. They stand beside the road at the end, and on the Credits page.

<!-- credits: made by tools/credits.mjs -->

Story, design and direction: Victor Isaac.

| What | Who or what | How | Where |
|---|---|---|---|
| Code | TypeScript, Three.js, Vite, Vercel | Written with Claude as the coding partner. Three.js and Vite: MIT licence. | [threejs.org](https://threejs.org)<br>[vite.dev](https://vite.dev)<br>[vercel.com](https://vercel.com) |
| Text AI in the game | Claude Sonnet 5.6, Claude Haiku 5.5, gpt-oss-120b on Groq | It writes your five stones, speaks for The Other and reads your own answers. Plain code decides what they count for. | [anthropic.com](https://www.anthropic.com)<br>[groq.com](https://groq.com) |
| Voices | Google Gemini | Generated with Gemini text to speech. | [aistudio.google.com](https://aistudio.google.com) |
| Music | Google Flow Music | Generated, prompted for acoustic instruments. | [flowmusic.app](https://www.flowmusic.app) |
| Movement | Mixamo | Walking, running, sitting, waving, sword moves, hits and falls are motion capture clips from Adobe Mixamo. The skeleton is Mixamo's Xbot, from the three.js examples. Adobe's own terms. | [mixamo.com](https://www.mixamo.com) |
| You and Neri | MakeHuman, Donitz, Rehman Polanski, punkduck | Two people made with MakeHuman, in clothes from its community. Neri's boots are by punkduck. CC0, the boots CC BY 4.0. | [static.makehumancommunity.org](https://static.makehumancommunity.org) |
| The eye in the hill | Jeffrey Tuhtan | The scales come from his scan of a crocodile. The brow, the lids and the eye are built for this game. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/889ef0150eef4eee90616feb34deb53d) |
| The giant under the hill | Jeffrey Tuhtan | His scan of a crocodile again, 120 metres long and asleep under the snow. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/889ef0150eef4eee90616feb34deb53d) |
| The church on the hill | andrea.notarstefano | Karelian Orthodox Chapel. The bell and its rope are built for this game. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/0dbc0ad6c0e5447cb817711f2167f76f) |
| The firs | evolveduk | Fir tree, made into three trees in three sizes. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/3f39aa5485e94477a36b435f7a1a8b54) |
| The mouth that takes the sun and comes to the door | Abby_Holzworth1 | Anglerfish, in our colours, without its tail, and with a jaw that moves. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/5e2f4b2d2e1a4613a008b6caaf40d50c) |
| Greed, the chest | Corey Keeling | Mimic, in our colours, with a lid that moves. The cups in the snow are Brass Goblets from Poly Haven. The neck, the gorge and the bridge are built for this game. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/daec1bc608d640598b94700067382ecd) |
| Wrath, the skulls | Cyril43 | Demon Skull (Textured). Made light, given a jaw that moves, broken into pieces, our colours and fire. The necks are built for this game. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/0d80a357e2a4422883c6dc4b6095b7d3) |
| Envy, the angler, and the mouth at the door | Abby_Holzworth1 | Anglerfish. Made light, given a jaw that moves, our colours and light. The neck, the line and the lake are built for this game. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/5e2f4b2d2e1a4613a008b6caaf40d50c) |
| Pride, the elder dragon | facerate | elder dragon (ready for 3D print). Made light, given a surface of marble with gold in the cracks, broken into pieces. The neck, the crown, the court and the clouds are built for this game. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/7e8d9fca2e8b4f35aa494d86a48d2e7c) |
| Gluttony, the mouth in the snow | POLYCOSM | Screaming Mouth Sculpt. Made light, given a jaw that closes, a flat tongue to walk on, a surface of stone and snow. The belly, its throats and the soup are built for this game. The food, the tables and the chairs are scans from Poly Haven. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/49351fdbda3440d0999f6a590f2dd15b) |
| Lust, the star of the theatre | TooManyDemons | Arachne, Weaver of the Gods. Made light, cut at the joints so that eight legs can walk, given a red gown and our colours. The theatre is built for this game, with chairs, a chandelier and gold frames scanned by Poly Haven. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/1eafa0bf9508469eb9553a763aebbdd9) |
| The dresses in the theatre | Mindfront | F_Dress_09, from the MakeHuman community. Made light, in our colours. The guests are made with MakeHuman. CC BY 4.0. | [static.makehumancommunity.org](https://static.makehumancommunity.org/assets/assetpacks/dress03.html) |
| The heads far away | Corey Keeling, Cyril43, Abby_Holzworth1, facerate, Lexington Dath, TooManyDemons | Mimic, Demon Skull, Anglerfish, elder dragon, Pig Demon and Arachne, Weaver of the Gods. Made light and given our colours. The necks are built for this game. CC BY 4.0. | [sketchfab.com](https://sketchfab.com/3d-models/daec1bc608d640598b94700067382ecd)<br>[sketchfab.com](https://sketchfab.com/3d-models/0d80a357e2a4422883c6dc4b6095b7d3)<br>[sketchfab.com](https://sketchfab.com/3d-models/5e2f4b2d2e1a4613a008b6caaf40d50c)<br>[sketchfab.com](https://sketchfab.com/3d-models/7e8d9fca2e8b4f35aa494d86a48d2e7c)<br>[sketchfab.com](https://sketchfab.com/3d-models/bba636efaee04b3ea988b2ae4487cfc1)<br>[sketchfab.com](https://sketchfab.com/3d-models/1eafa0bf9508469eb9553a763aebbdd9) |
| The armour | Hunyuan3D-2 | Shape from Tencent Hunyuan3D-2, after a picture by Google Gemini. Rigged during the build. Tencent Hunyuan 3D 2.0 Community Licence. | [github.com/Tencent-Hunyuan/Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2) |
| Stone, statues and props | Poly Haven | Scanned textures, skies and models. CC0. | [polyhaven.com](https://polyhaven.com) |
| Architecture | Blender | Arches, piers and spires are built by Blender scripts written for this game. | [blender.org](https://www.blender.org) |
| Lettering | Grenze, Grenze Gotisch | Designed by Renata Polastri and the Omnibus-Type team. SIL Open Font License 1.1. | [github.com/Omnibus-Type/Grenze](https://github.com/Omnibus-Type/Grenze)<br>[github.com/Omnibus-Type/Grenze-Gotisch](https://github.com/Omnibus-Type/Grenze-Gotisch) |
| Sounds | rubberduck, qubodup, artisticdude, Kenney, StarNinjas, bart, themightyglider, PagDev, IgnasD, PWL, bonebrah, AntumDeluge, eXpl0it3r | Recorded sounds from OpenGameArt, cut and layered for this game. SOUNDS.md in the code lists every one. All CC0. | [opengameart.org](https://opengameart.org) |

**The questions lean on** Sigmund and Anna Freud, Carl Jung, Leon Festinger, Viktor Frankl, Carl Rogers, Stanley Milgram, Erich Fromm, Lee Ross, Fuschia Sirois and Timothy Pychyl. On what they wrote. None of them took part, and no line in the game is a quotation from them.

<!-- /credits -->

**Trailer:** every shot was recorded inside the running game. The camera moves, four key lights and the colour grade were made for the trailer; the world, characters and fights are the game's own.

## Licence

Copyright 2026 Victor Isaac. The code I wrote is under the [Apache License 2.0](LICENSE). That covers `src`, `api`, `shared`, `tools`, `tests`, `index.html` and the arches and spires my Blender script builds (`public/m/kit.glb`), and nothing else. These parts keep their own terms:

| Part | Files | Terms |
|---|---|---|
| Movement and skeleton | `public/m/moves.bin`, `public/m/body.glb` | From Adobe Mixamo, under Adobe's terms. Please do not take them out of the game. |
| The keeper's armour | `public/m/hero.glb` | Shape made with Hunyuan3D-2, under the [Tencent Hunyuan 3D 2.0 Community Licence](https://github.com/Tencent-Hunyuan/Hunyuan3D-2/blob/main/LICENSE). That licence does not apply in the EU, the UK and South Korea. |
| Textures, skies, statues and props | `public/t`, `public/sky`, most of `public/m` | [Poly Haven](https://polyhaven.com/license), CC0 |
| Voices | `public/v` | Made with Google Gemini, under Google's terms |
| Music | `public/a` | Made with Google Flow Music, under Google's terms |
| Sounds | `public/s` | Cut and mixed from CC0 recordings on OpenGameArt. [SOUNDS.md](SOUNDS.md) lists every one |
| Lettering | loaded from Google Fonts | Grenze and Grenze Gotisch, SIL Open Font License 1.1 |
| Three.js | installed by npm | MIT |

## The fermentation process

The version I submitted at 6 PM on 22 December is kept on the branch [`submitted-larpathon-2026-12-22`](https://github.com/victorisaacchinta-eng/obviously/tree/submitted-larpathon-2026-12-22). That is Batch 0, the hackathon entry. Everything after it was made after the deadline.

The game gets better with time, so I call it fermentation. Every update is a batch, like a small DLC. People play the game, and what they do not understand becomes the work list. An AI (Claude) builds the batch, plays the game to the end to test it, and deploys it. I decide what goes in, and nothing big goes out without my yes.

| Batch | When | What started it | What changed |
|---|---|---|---|
| 0 | 22 Dec, 6 PM | The hackathon | The submitted game |
| 1 | 22 Dec, 7:30 PM | The first friend who played it got stuck in a fight that never ended, and could not reach the last guard | You see why one angry man becomes two, and the last guard can be reached and beaten |
| 2 | 22 Dec, 8:40 PM | He finished it and still did not know what it was about | Plain words, four questions instead of eleven, one key for talking and helping |
| 3 | 22 Dec, 9:40 PM | A second friend walked through walls | Walls are read from the geometry, and the camera stays behind you |
| 4 | 22 Dec, 10 to 11 PM | The last guard took too long, one player beat him by trying keys at random, and one version could not be beaten at all | Three different rounds, and he gets kinder each time you go down |
| 5 | 22 Dec, 11 PM | Closing the tab lost everything | The game saves by itself, and Esc opens a menu |
| 6 | 22 Dec, 11:40 PM | "I didn't get the story" | A new first five minutes: your own words on the first stone, somebody behind it, and a man at the gate who puts out the lights |
| 7 | 23 Dec, 2:20 AM | Not from players. I wanted it to run on a normal laptop | Low, Medium and High graphics, picked for your laptop. The cloak costs half the time it did |
| 8 | 23 Dec, 3:20 AM | Not from players | Opening credits, end credits and a Credits page |
| 9 | 23 Dec, 6 AM | The story again | Three short memories of that night, gold with a name, angry men with names, and a morning where the child gets an answer |
| 10 | 23 Dec, 6:30 AM | Not from players | A phone gets a picture and the link, and downloads nothing else |
| 11 | 23 Dec, 9:40 AM | I said the sounds were the weak part | Real recorded sounds in place of the ones made in code |
| 12 | 23 Dec, 3 PM | "not gud, change it", a friend about my name in the opening. And three small mistakes the AI players found | The opening starts with the story, my name stands at the end, and you walk 6 seconds sooner. Nobody appears without a cloak any more, a warning goes when it is no longer true, and no pillar stands in front of a writing |
| 13 | 23 Dec, 4 to 8 PM | The three doors at the Crossing looked closed, and after Continue the counter forgot what you had done | You see into the doors and the light takes you in. Continue shows how many excuses are already beaten |
| 14 | 23 Dec, 8 PM | I was not happy with how the game looks | What comes next: a first look, on its own page. It is the start of a bigger version, with real people, real moves and a house where somebody lives. The full game stays the main game |
| 15 | 23 Dec, night | Not from players. An AI reviewer saw six pictures and named the cheapest things: the columns of light "read as map markers", "the necks are smooth tubes" and "one tree is repeated" | The first head is in the first look: the hill with a church on it, and what sleeps under it. Warm steam in place of the columns, necks with folds, light inside the mouths, a wood with groups and gaps |
| 16 | 23 Dec, later that night | Two AI players got lost on the hill and stopped at three of five. One hit a rock that had no light in it. One said the mouth at the door looked like "a black ball with stuck-on teeth" | You see the next light from every stone, small sparks fly out of the lamp to show the way, and a real mouth comes to the door. The same mouth takes the sun |
| 17 | 23 Dec, before midnight | Not from players. An AI reviewer named the cheapest things again: the far necks "look like stacked, jagged cardboard cones", the snow had "no drifts", the coins were "like UI markers" | The second head is in the first look: Greed, a chest with teeth on a bridge over a deep hole full of gold. Wind in the snow, light on the necks, coins that lie in the snow |
| 18 | 23 Dec, late | Three AI players lost the way on the hill, and two fell off the rock with the chest. One stopped at 5 of 38 coins: "the chest made me tired" | Neri's flame flies ahead of you, along the road, and waits. After every stone the view turns to the next light. The sleeping giant is solid. The chest wants 26 coins and waits longer for you, and nobody falls off its rock any more. Falling asleep on the hill costs time, not a stone |
| 19 | 24 Dec, after midnight | Not from players. An AI reviewer named the cheapest things in the third fight: the broken pieces "look like torn foil or paper", the lava was "flat orange paint blotches", the names over the heads "look like debug text" | The third head is in the first look: Wrath, two burning skulls on a field of swords. Cracks that glow from below, necks like broken plates of coal, and over each head a whole excuse, like "It was my phone." |
| 20 | 24 Dec, night | One AI player beat the new lake at the first try and called it "A bit easy and very short". An AI reviewer said the spikes in the ice "read as placeholder hazard markers", and saw "a flat glowing disc for an eye" | The fourth head is in the first look: Envy, a black frozen lake, and the bait on the line is you, one beat late. A third round where he has to break the ice with your sword, slabs of ice in place of the spikes, and an eye that follows you |
| 21 | 24 Dec, early morning | An AI player came down from the new steps and the game did not notice: '"Go down again" stayed, but I was already down.' She also found it "A bit easy". An AI reviewer called the neck "a lumpy tube with a blurry, stretched texture", the crown "like a party prop", and said a broken column looked "like crumpled cloth, not snapped stone" | The fifth head is in the first look: Pride, a marble dragon with a crown, above the clouds. Every step up makes it taller, three gold ropes hold it up, and the last one is tied to you. The steps notice you now, a second light walks round the second rope, the neck is the same stone as the head, the crown is worn and dented, and stone breaks like stone |
| 22 | 24 Dec, morning | An AI player finished the new part and told a friend: "You are in the stomach of a dragon, you choke it with dinner tables and then you surf out on a table when it burps, but the camera is terrible." She read "Step back from the food!" while the goal told her to push tables: "Two opposite orders." An AI reviewer called the landing "the weakest" shot, said the black rock looks "like a model whose texture did not load", and warned that the closed holes would be read as rude | The sixth head is in the first look: Gluttony, a warm cave that is a mouth. In its belly you push three laid tables into three mouths, stay hungry, and ride home on your own table. The camera stays in the room now, one word stands for one thing, the hunger comes when a table is on its way and not on a clock, eating costs you time, the holes are mouths with teeth, and you land in a spray of snow on one knee |
| 23 | 24 Dec, morning | An AI player said of the lamps beside the stage: "The monster is walking and my screen is only black curtain." At the words "Take a bow" she wrote "First I thought bow and arrow", and later "The third bow is boring. Two is enough." An AI reviewer wrote that "the building looks like a metal shed", and that the two people on the stage look "like two models dropped on the same spot" | The last of the seven heads is in the first look: Lust, a theatre of wood and cloth in the snow, and a full house that came only for you. She is real only while you look at her, so you walk backwards. The cloth steps aside for the camera now, the words are simpler, the third bow comes by itself, the house is striped cloth with bulbs round the door, there is a step of space between the two on the stage, and when the walls fall all the chairs are empty |
| 24 | 24 Dec, before noon | An AI player ran into the last crack in the back of the dragon, because the game had just told her "Jump IN!", and a moment later it said "Jump over the cracks!". She wrote "I did what she said and got punished." In the last scene she saw two suns, and nobody told her that the sun is the clock. An AI reviewer said the crack "looks like a hole in the model" and the rings read as "bent orange timber, not ribs" | The new version has its ending. The whole body stands up and you run down its back, between its ribs, while the chairs, swords and columns of the seven heads slide past. In its chest there is one ring for every "five minutes", and behind the last one the small room from the first minute, where you are still sitting. You hold one key until you really get up. Then come five real minutes of sunrise. The hole is a hole now, with a light you see from far away, she says "Jump in" only after the last crack, the rings are bone, there is one sun, and she tells you to go and do your thing until it is up |
| 25 | 24 Dec, noon | Measured in Chrome on my MacBook Air with an empty shader cache, like a visitor who opens the new version for the first time: 10.6 seconds from Begin to the first picture. In the first 20 seconds the picture stood still for 12.7 seconds in all, and after the first picture up to 1.3 seconds in one piece. All models together also filled more than 700 MB of picture memory, even on Low | Every new place is now prepared in the background while you walk, and it comes into the picture when it is ready. The same measurement, twice: 5 and 6.2 seconds to the first picture, less than 4 seconds of standing still in all, and never longer than 0.42 seconds after the first picture. After that it runs at 60 pictures a second on High, also in the theatre and on the back of the dragon. Pictures leave the memory when a place is behind you, and Low uses smaller ones: 169 MB on the hill instead of 736. The new version also remembers now which heads are down, so you can close the tab and come back |
| 26 | 24 Dec, noon | An AI reviewer looked at the five small things beside the way before they went live. The animal under the ice was "a smooth bulb with a middle seam, stretched skin and seven near-identical straight arms". The table stood on "flat white blobs". The words cut into the door and the scale were "a clean computer font" | The animal has its light on the edges now, and every neck winds in its own way. The table stands in the snow, with a small drift at each leg. Every letter is made of separate knife cuts, no two the same |
| 27 | 24 Dec, afternoon | One new AI player played the whole new story to its last page and could tell it again: "Every head is one bad habit and talks in MY voice." She hit a gold rope about 14 times and nothing happened: "The first rope was just dead, no sign why." In the last scene she wrote "Most important moment and bad camera." On the back of the dragon she jumped when the screen said Jump, and fell. Her whole report is in [docs/ferment](docs/ferment/02-one-player-the-whole-story.md) | You can cut either rope first. The camera stays inside the house and shows Neri when you take her hand. A jump that starts at the word Jump always reaches the other side. In the theatre you can walk away and not bow. The ride through the throat is about twice as long, and the goals and a few lines are clearer |
| 28 | 24 Dec, afternoon | An AI reviewer looked at six pictures before this went live. The soup in the throat had "no reflection, knife-hard edge against the walls", and the table "sits on top like a sticker". The mouths in the belly had "a row of tiny, evenly spaced glowing pegs with no gums". The neck behind the bridge was "a stack of jagged rings" | The soup runs fast now, with froth along the walls and a wake behind the table. The mouths have fewer and bigger teeth, no two alike, in real gums. The snow has blown up the necks, so they stand in the ground |

The new version is [obviously.live/?next](https://obviously.live/?next). It has one story from the first minute to the last, and five small things beside the way that nobody tells you about. The next batches make it better. When a part is finished it goes live the same way.

## Known limits

- Three of the seven sins are full realms. The other four are people you meet.
- It needs a real graphics chip and a keyboard. It is not made for phones.
- English only.
- The game does not store what you type. While you play, it is sent to the AI providers above to be read.
- It is a game. It is not therapy and it does not diagnose anyone.
