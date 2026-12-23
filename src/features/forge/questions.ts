import type { Trait } from './result'

export interface Answer {
  text: string
  /** Get 3, 2 and 1 points. */
  leans: readonly [Trait, Trait, Trait]
}

export interface Question {
  text: string
  answers: readonly [Answer, Answer, Answer, Answer]
}

const answer = (text: string, ...leans: Answer['leans']): Answer => ({ text, leans })

export const questions: readonly Question[] = [
  {
    text: 'You arrive at a festival with no plan. What comes first?',
    answers: [
      answer('Follow the music and bring everyone along', 'instinct', 'control', 'versatility'),
      answer('Walk the whole street once, then choose', 'precision', 'control', 'adaptability'),
      answer('One thing from every stall', 'versatility', 'aggression', 'adaptability'),
      answer('A good place to sit. The night is long', 'resilience', 'adaptability', 'instinct'),
    ],
  },
  {
    text: 'A friend challenges you to a game you’ve never played.',
    answers: [
      answer('Attack from the first turn and learn on the way', 'aggression', 'instinct', 'resilience'),
      answer('Copy their best move and use it on them', 'adaptability', 'precision', 'versatility'),
      answer('Lose a round or two. I’ll outlast them', 'resilience', 'adaptability', 'instinct'),
      answer('Read every rule, then set up one good move', 'control', 'precision', 'aggression'),
    ],
  },
  {
    text: 'A river blocks your path.',
    answers: [
      answer('Jump in. How deep can it be?', 'instinct', 'aggression', 'resilience'),
      answer('Find the narrowest point and cross there', 'precision', 'adaptability', 'versatility'),
      answer('Try a raft, a rope and a bridge until one works', 'versatility', 'aggression', 'control'),
      answer('Talk the ferryman into a free ride', 'control', 'instinct', 'versatility'),
    ],
  },
  {
    text: 'What’s in your bag for a long trip?',
    answers: [
      answer('One good tool I know inside out', 'precision', 'adaptability', 'control'),
      answer('A little of everything', 'versatility', 'adaptability', 'control'),
      answer('Spare food, spare water, spare shoes', 'resilience', 'adaptability', 'control'),
      answer('Cards, snacks and a speaker', 'instinct', 'control', 'versatility'),
    ],
  },
  {
    text: 'Someone talks over you.',
    answers: [
      answer('Talk louder', 'aggression', 'versatility', 'resilience'),
      answer('Let them finish, then use their own words', 'adaptability', 'precision', 'versatility'),
      answer('Go quiet until they notice', 'control', 'precision', 'aggression'),
      answer('Say the first thing that comes to mind', 'instinct', 'aggression', 'resilience'),
    ],
  },
  {
    text: 'A storm knocks out the lights.',
    answers: [
      answer('Start a story game by candlelight', 'control', 'instinct', 'versatility'),
      answer('Go outside to watch it up close', 'aggression', 'versatility', 'instinct'),
      answer('Hand out the candles I’d already packed', 'precision', 'control', 'adaptability'),
      answer('Sleep. It will pass', 'resilience', 'adaptability', 'instinct'),
    ],
  },
  {
    text: 'Your plan falls apart halfway.',
    answers: [
      answer('Push harder and finish it anyway', 'aggression', 'instinct', 'resilience'),
      answer('Keep what still works and change the rest', 'adaptability', 'resilience', 'versatility'),
      answer('Find the exact step that broke', 'control', 'precision', 'aggression'),
      answer('Move on to plan B. Or C. Or D', 'versatility', 'aggression', 'control'),
    ],
  },
  {
    text: 'How do you like to win?',
    answers: [
      answer('With one clean move', 'precision', 'aggression', 'control'),
      answer('With everyone still laughing', 'control', 'instinct', 'versatility'),
      answer('With something even I didn’t see coming', 'instinct', 'aggression', 'resilience'),
      answer('By being the last one standing', 'resilience', 'adaptability', 'instinct'),
    ],
  },
]
