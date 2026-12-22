import type { RealmId } from './rules.js'

// Written by us. The ideas are credited on the "Ideas behind this" page.
// None of these are quotations, and the model may only choose between them.
export interface HardQuestion { id: string; fits: string; text: string }

export const QUESTIONS: Record<RealmId, HardQuestion[]> = {
  sloth: [
    { id: 's1', fits: 'avoiding because of fear of failing or not being good enough', text: 'If you had tried properly and still failed, what would that have said about you?' },
    { id: 's2', fits: 'someone else is affected by the delay', text: 'Who is paying for the thing you keep calling later?' },
    { id: 's3', fits: 'tired, bored, did not feel like it, or no clear reason', text: 'What feeling were you really getting away from?' },
  ],
  greed: [
    { id: 'g1', fits: 'identity, pride in what was earned, or keeping score', text: 'If everything you own were gone tonight, what would be left to describe?' },
    { id: 'g2', fits: 'wanting more, never enough', text: 'What did you once badly want to have, and no longer notice?' },
    { id: 'g3', fits: 'not noticing or not caring about the one behind', text: 'Who has been behind you lately, and how long since you looked?' },
  ],
  wrath: [
    { id: 'w1', fits: 'anger that seems bigger than the cause', text: 'Who were you really angry at?' },
    { id: 'w2', fits: 'blames the other person', text: 'When you do the same thing, what do you call it?' },
    { id: 'w3', fits: 'self defence, or did not strike at all', text: 'What did being angry let you avoid feeling?' },
  ],
}
