# The Sevenfold

**Play it: https://obviously.live** (Chrome, Edge or Safari on a laptop, headphones on)

A dark, playable story about the excuses we make. Seven people were left to guard a city. Each of them put one small thing off, and the sun stopped. You walk in with a lamp, and the final boss is, obviously, you.

Built solo by Victor Isaac for Larpathon, 22 December 2026.

## The real problem

This week I was in a holiday mood. I got lazy, I kept putting my college work off, and then I had to catch up on a lot of it at once. The game turns that into rules you can feel: say "Later" and the thing you skipped comes back heavier.

## What it does

You type one real thing you have been avoiding. The game breaks it into five stones and builds a realm out of it. Then you walk.

| Place | What you do | What it is about |
|---|---|---|
| The shore | People hold out a hand. You can stop, or walk past. | Small careless acts |
| The Crossing | A hub. Three doors, any order. | Where the realms connect |
| The Unrisen Nave (Sloth) | Break your five stones, or press **L** for Later. | Putting things off |
| The Counting House (Greed) | Carry gold and get slower. A child follows you. | What you hold on to |
| The Won Field (Wrath) | Hit the shades and they split. Stand still and they fade. | Blame |
| The Still Water | The Other repeats your own excuses. Hitting it does nothing. | You |

Envy, Pride, Gluttony, Lust and one who "only obeyed" are keepers you can find and talk to off the main path. They ask you questions, and what you answer comes back at the end.

**Controls:** WASD or arrows to walk, mouse to look, J or click to strike, E to hold the light or speak, L for Later. Touch controls appear on phones.

## The twist

You cannot win the last fight by fighting. The Other wears a white mask, and a piece of it only breaks when you say plainly what *you* did, without handing it to anyone else. Underneath is the same iron face you have been wearing. You do not kill him. You give him your lamp.

## The AI mode

AI has four jobs, all in [`api/oracle.ts`](api/oracle.ts):

1. **stones**: break the thing you typed into five real, small steps
2. **choose**: pick which written question fits what you just did in a realm
3. **voice**: let The Other speak your own excuse back to you
4. **read**: read your answer and report whether you named it, owned it, or blamed someone

**The AI reads. The code decides.** The model never decides whether the mask breaks. It returns a reading, and [`shared/rules.ts`](shared/rules.ts) applies the rule.

If a model is slow or down, the next one answers: Claude Sonnet 5.6, then Claude Haiku 5.5, then the free `openai/gpt-oss-120b` on Groq. If all of them are down, written lines and a plain-text reader take over, so the game can always be finished.

## Scoring

There is no number. The game keeps a ledger: who you helped on the shore and who you passed, which stones you put off, what you carried, how often you struck. The end screen shows the excuse you gave in each realm and what you finally said instead.

## How the questions are checked

- The realm questions and keeper lines are written by us and fixed in the repo. The AI picks from the list and cannot invent one.
- When the AI quotes you, the quote is only accepted if those exact words are in what you typed.
- Every AI answer must match a strict schema and pass our own check, or the next provider is asked.
- If something you write sounds like you may be in danger, the character is dropped and the game says so plainly. This runs before the model and again after it.
- `npm test` checks the rule for breaking the mask, the quote check, the reader used without AI, the safety check, and that every keeper line has a recorded voice.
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
- **Trailer:** the first 21 seconds are an animated prologue made with Google Flow (Nano Banana stills, Veo motion) and are not in the game. Everything after the "Real gameplay from here on" label was recorded from the running build.
- **Hero armour:** concept image from Gemini, shape from Hunyuan3D-2, rigged during the build. **Skeleton and walk cycles:** Mixamo's Xbot from the three.js examples.
- **Textures, statues and props:** Poly Haven (CC0). **Architecture:** modelled with Blender scripts.

## Known limits

- Three of the seven sins are full realms. The other four are people you meet.
- It needs a real graphics chip. It lowers its own quality to stay smooth, but old phones will struggle.
- Best on a laptop with a mouse. Touch works but is less comfortable.
- English only.
- The game does not store what you type. While you play, it is sent to the AI providers above to be read.
- It is a game. It is not therapy and it does not diagnose anyone.
