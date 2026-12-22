import type { RealmId } from './rules.js'

// Written by us. The ideas are credited on the "Ideas behind this" page.
// None of these are quotations, and the model may only choose between them.
export interface HardQuestion { id: string; fits: string; text: string }

export const QUESTIONS: Record<RealmId, HardQuestion[]> = {
  sloth: [
    { id: 's1', fits: 'avoiding because of fear of failing or not being good enough', text: 'If you had truly tried and it still was not enough, what would you have to admit about yourself?' },
    { id: 's2', fits: 'someone else is affected by the delay, or they walked past people who needed them', text: 'Who has stopped asking you, because they already know the answer?' },
    { id: 's3', fits: 'tired, bored, on the phone, did not feel like it, or no clear reason', text: 'What do you feel in the ten seconds before you reach for something easier?' },
  ],
  greed: [
    { id: 'g1', fits: 'status, being seen, keeping score, or proving something', text: 'If nobody could ever know you had it, would you still want it?' },
    { id: 'g2', fits: 'wanting more, never enough', text: 'What did you once beg for, and now walk past every day?' },
    { id: 'g3', fits: 'not noticing or not caring about the one behind', text: 'Who paid for the last thing you won?' },
  ],
  wrath: [
    { id: 'w1', fits: 'anger that seems bigger than the cause, or aimed at someone who did not deserve it', text: 'Who were you too afraid to be angry at, so you found someone safer?' },
    { id: 'w2', fits: 'blames the other person', text: 'What did you say, knowing exactly where it would hurt?' },
    { id: 'w3', fits: 'self defence, or did not strike at all', text: 'If you put the anger down, what would you have to feel instead?' },
  ],
}
