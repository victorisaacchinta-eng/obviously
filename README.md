# The Sevenfold

**Play it: https://obviously.live** (Chrome, Edge or Safari on a laptop, headphones on)

Everyone in this city kept saying "later", and the sun stopped. You carry the last lamp. Beat three excuses, bring the morning back, and face the one who makes them: obviously, you.

Built solo by Victor Isaac for Larpathon, 22 December 2026.

## The real problem

This week I was in a holiday mood. I got lazy, I kept putting my college work off, and then I had to catch up on a lot of it at once. The game turns that into rules you can feel: say "Later" and the thing you skipped comes back heavier.

## What it does

A stone blocks the road, and it asks "What is one thing you keep putting off?". You pick an answer or type your own, the words burn themselves into the stone, and it breaks only one small step at a time. Somebody was shut in behind it. Then you walk. A line at the top always says what to do now and how many excuses are beaten, and every place that matters carries its name. After each door the game says in one line what you did in there and what it means.

A full run asks four questions: one at the start, and one for each excuse at the last guard. Each one says why it is asked.

| Place | What you do | What it is about |
|---|---|---|
| The shore | Break the stone with your own words on it, or walk past it and meet it again, bigger. Light the lamps of the people who sat down to wait. At the gate a man in a mask puts out every light, and you learn to stop his sword. | The first step |
| The Crossing | The masked man goes down the well and pulls it shut. Three doors keep it shut, in any order. | The three excuses he made that night |
| The Unrisen Nave (Sloth) | Break your five stones. The ones you leave for later come back bigger. | "Later" |
| The Counting House (Greed) | Carry gold and get slower. A child follows you. | "I wanted something else more" |
| The Won Field (Wrath) | Hit the angry men and they split. Hold up your lamp and they burn out. | "It is their fault" |
| The Still Water | The last guard is you. Hit him and you hurt yourself. Stop his blows with your light, then answer him. | You |

Envy, Pride, Gluttony, Lust and one who "only obeyed" are keepers you can find and talk to off the main path. They ask you questions, and what you answer comes back at the end.

**Controls:** WASD or arrows to walk, Shift to run, mouse to look, left click to hit, right click to block, E to talk and help. When E does something, the game says what, right where you are looking. Any key skips a scene. Esc opens the menu: mouse speed, volume, subtitle size, less motion. The game saves by itself in your browser, so you can close the tab and continue later. It is made for a laptop or desktop.

## The twist

You cannot win the last fight by fighting. The Other wears a white mask, and a piece of it only breaks when you say plainly what *you* did, without handing it to anyone else. You can pick your answer or write it. Two of the four choices are honest and two are one more excuse, and the game does not say which. If you are not ready, you can leave the mask on and still finish, and the end screen will say so. Underneath is the same iron face you have been wearing. You do not kill him. You give him your lamp.

## The AI mode

AI has three jobs, all in [`api/oracle.ts`](api/oracle.ts):

1. **stones**: turn the thing you keep putting off into five small steps, and write the answers you can choose from at the end, about your thing
2. **voice**: let The Other defend each excuse, using what you put off and what you did behind that door
3. **read**: when you write your own answer, read it and report whether it answers the question, and whether you named it, owned it, or blamed someone

**The AI reads. The code decides.** The model never decides whether the mask breaks. It returns a reading, and [`shared/rules.ts`](shared/rules.ts) applies the rule.

If a model is slow or down, the next one answers: Claude Sonnet 5.6, then Claude Haiku 5.5, then the free `openai/gpt-oss-120b` on Groq. If all of them are down, written lines and a plain-text reader take over, so the game can always be finished.

## Scoring

There is no number. The game keeps a ledger: who you helped on the shore and who you passed, which stones you put off, what you carried, how often you struck. The end screen shows each excuse, what you did behind its door, and what you finally admitted.

## How the questions are checked

- The questions and keeper lines are written by us and fixed in the repo ([`shared/picks.ts`](shared/picks.ts)). The AI writes only the choices under them, and code checks each one: an "honest" choice has to start with "I" and blame nobody, or a written one is used in its place.
- Random, copied or off-topic text never counts as an honest answer. The game asks again in simpler words, with an example, and there is always a way on.
- When the AI points at your words, they only count if you really typed them.
- Every AI answer must match a strict schema and pass our own check, or the next provider is asked.
- If something you write sounds like you may be in danger, the character is dropped and the game says so plainly. This runs before the model and again after it.
- `npm test` checks the rule for breaking the mask, the quote check, the reader used without AI, the check for random text, the check on the choices, the safety check, and that every keeper line has a recorded voice.
- During the build, an automated player walked the game with the AI switched off to find places where a path gets stuck.

## Run it

```bash
npm install
npm run dev      # the game, with written lines in place of AI
npm test
npm run build
```

The AI jobs run as a Vercel function and need `ANTHROPIC_API_KEY` and/or `GROQ_API_KEY`.

## Made with

- **Code:** TypeScript, Three.js, Vite, Vercel. Written today with Claude as the coding partner.
- **Text AI in the game:** Claude Sonnet 5.6, Claude Haiku 5.5, `openai/gpt-oss-120b` on Groq (free)
- **Voices:** generated with Gemini TTS. **Score:** generated in Google Flow Music, prompted for acoustic instruments.
- **Trailer:** every shot was recorded inside the running game. The camera moves, four key lights and the colour grade were made for the trailer; the world, characters and fights are the game's own.
- **Hero armour:** concept image from Gemini, shape from Hunyuan3D-2, rigged during the build. **Skeleton and walk cycles:** Mixamo's Xbot from the three.js examples. **Sword moves, hits and falls:** motion capture clips from Mixamo.
- **Textures, statues and props:** Poly Haven (CC0). **Architecture:** modelled with Blender scripts.

## Changed after the deadline

The version that was submitted at 6 PM on 22 December is kept on the branch [`submitted-larpathon-2026-12-22`](https://github.com/victorisaacchinta-eng/obviously/tree/submitted-larpathon-2026-12-22). What came after is from watching the first people play it: a fight that could never end, a last guard they could not reach, questions they did not understand, and walking that took too long.

## Known limits

- Three of the seven sins are full realms. The other four are people you meet.
- It needs a real graphics chip and a keyboard. It is not made for phones.
- English only.
- The game does not store what you type. While you play, it is sent to the AI providers above to be read.
- It is a game. It is not therapy and it does not diagnose anyone.
