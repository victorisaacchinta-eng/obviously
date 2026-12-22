// The fallen keepers. Seven sins, seven people, one face.
// Each asks one question built on a real idea from psychology. The words are ours, not quotations.
export interface Choice { say: string; reply: string; told: string }
export interface Keeper { id: string; name: string; sin: string; idea: string; cloak: string; greet: string; ask: string; choices: [Choice, Choice, Choice]; clue: string }
export const KEEPERS: Record<'invara' | 'superba' | 'gulan' | 'luxen' | 'corvan', Keeper> = {
  invara: { id: 'v', name: 'Invara', sin: 'Envy', idea: 'Leon Festinger, social comparison', cloak: '#4f5f58', greet: 'Do not light it. I was warm once, until I saw how warm the others were.', ask: 'Someone your age, with your chances, finally fails. What do you feel first?', choices: [
    { say: 'Sorry for them', reply: 'Sorry first. And then? There is always an and then.', told: 'said they feel only sorrow when a rival fails' },
    { say: 'Relief', reply: 'Relief. Thank you. Everyone else has lied to me about that one.', told: 'admitted they feel relief when a rival fails' },
    { say: 'I look away', reply: 'You look away. So did I. I looked away for so long that I forgot what I was looking for.', told: 'said they look away when a rival fails' }], clue: 'There were eight of us. Go back and count the hooks.' },
  superba: { id: 'p', name: 'Superba', sin: 'Pride', idea: 'Carl Jung, the shadow', cloak: '#6b2f3a', greet: 'Stand up straight when you speak to me.', ask: 'Think of the person you cannot stand. What is wrong with them?', choices: [
    { say: 'They are fake', reply: 'Fake. And when did you last say exactly what you meant?', told: 'said the person they hate most is fake' },
    { say: 'They are weak', reply: 'Weak. Who taught you that was the worst thing to be?', told: 'said the person they hate most is weak' },
    { say: 'They are arrogant', reply: 'Arrogant. You said that very quickly, for someone so humble.', told: 'said the person they hate most is arrogant' }], clue: 'One of us walked away and called it nothing. He had your walk.' },
  gulan: { id: 'g', name: 'Gulan', sin: 'Gluttony', idea: 'Viktor Frankl, the empty hours', cloak: '#6a5a34', greet: 'Sit. Eat. It does not fill you, but it is something to do with your hands.', ask: 'The house is quiet. No one needs you tonight. What do you reach for?', choices: [
    { say: 'My phone', reply: 'And when the screen goes dark, whose face is in the glass?', told: 'reaches for the phone the moment it goes quiet' },
    { say: 'Work', reply: 'Of course. If you stop, you might hear it.', told: 'hides in work when it goes quiet' },
    { say: 'Nothing. I sit in it', reply: 'Then you are braver than me. Or you have not been alone long enough.', told: 'said they can sit in silence' }], clue: 'He ate at my table, the night the sun stopped. He said he was only resting.' },
  luxen: { id: 'x', name: 'Luxen', sin: 'Lust', idea: 'Carl Rogers, conditions of worth', cloak: '#7a3a52', greet: 'Look at me. No. Properly. People used to.', ask: 'If you stopped being useful tomorrow, who would still call you?', choices: [
    { say: 'I could name them', reply: 'Then say their names tonight. They do not know either.', told: 'could name the people who would still call' },
    { say: 'I am not sure', reply: 'You have never let yourself find out. That is an answer.', told: 'was not sure anyone would call if they stopped being useful' },
    { say: 'No one', reply: 'You believe that. It is not the same as it being true.', told: 'said no one would call if they stopped being useful' }], clue: 'We all have the same face. Have you truly not noticed?' },
  corvan: { id: 'k', name: 'Corvan', sin: 'The one who obeyed', idea: 'Stanley Milgram, obedience', cloak: '#3d4650', greet: 'They told me it was important that I continue.', ask: 'A calm voice tells you to hurt a stranger. It says it will take the blame. How far would you go?', choices: [
    { say: 'I would refuse', reply: 'Everyone says that. When it was tested, twenty six in every forty went all the way.', told: 'swore they would refuse an order to hurt someone' },
    { say: 'I do not know', reply: 'That is the only honest thing anyone has said in this field.', told: 'did not know how far they would go if ordered to hurt someone' },
    { say: 'Further than I would admit', reply: 'Then you know where the door is. Most men never see it.', told: 'admitted they would go further than they like if ordered to hurt someone' }], clue: 'The calm voice was my own. It always was.' },
}
export const VESPER = {
  first: ['You are late. You are always late.', 'Eight hooks. Seven lamps. I have stopped asking.', 'He went down the well, and pulled it shut behind him.', 'Three doors keep it shut. Behind each one is an excuse he made that night.', 'Which one do you use most? Start there.'],
  ask: 'Why are you here?',
  choices: [
    { say: 'To bring back the sun', reply: 'Brave. That is what he said, on his way out.', told: 'told the bell ringer they came to bring back the sun' },
    { say: 'Someone sent me', reply: 'No one sent you. There was no one left to send you.', told: 'told the bell ringer that someone sent them' },
    { say: 'I do not remember', reply: 'Good. Start there.', told: 'told the bell ringer they do not remember why they came' }] as [Choice, Choice, Choice],
  after: ['One lamp. You look worse. That is how you know it is working.', 'Did they tell you they were innocent? You told me that once, too.', 'Seven keepers, and every one of them wore the same face. You know whose it is. The floor is water now. Go down and see.'],
}
export const PASSAGE = {
  sloth: 'He did not refuse to light his lamp. He only asked for five more minutes.',
  greed: 'He counted the oil, and then the people, and then he only counted.',
  wrath: 'He was right, the first time he hit someone. He has been right ever since.',
  self: 'There was an eighth keeper. No one remembers his name. No one likes to ask.',
}
export const STONES = ['Dormis was the best of them. He only sat down because his feet hurt.', 'They woke him twice. He was very polite about it.', 'By the third night, the others had learned not to ask.', 'The snow began indoors.', 'No one is asleep in here. They are waiting to feel ready.']
export const WRITINGS: Record<'crossing' | 'sloth' | 'greed' | 'wrath', string[]> = {
  crossing: ['Eight nights, eight lamps, one oath', 'He said obviously'],
  sloth: ['I will start when I feel like it', 'Forgive me I was so nearly ready'],
  greed: ['One more and then I will stop', 'No one starved while I was looking'],
  wrath: ['He started it', 'I only wanted him to hear me'],
}
export const OTHER = { eight: 'Eight keepers. In all this city, you only ever met one.', first: 'You said it first. Obviously, one night changes nothing.' }
