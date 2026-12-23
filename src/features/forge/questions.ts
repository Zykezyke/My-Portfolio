import type { Trait } from './result'

export interface Answer {
  text: string
  /** Gets 2 points. */
  main: Trait
  /** Gets 1 point. */
  also: Trait
}

export interface Question {
  text: string
  answers: readonly [Answer, Answer, Answer, Answer]
}

const answer = (text: string, main: Trait, also: Trait): Answer => ({ text, main, also })

export const questions: readonly Question[] = [
  {
    text: 'You arrive at a festival with no plan. What comes first?',
    answers: [
      answer('Follow the music and bring everyone along', 'instinct', 'control'),
      answer('Walk the whole street once, then choose', 'precision', 'control'),
      answer('One thing from every stall', 'versatility', 'aggression'),
      answer('A good place to sit. The night is long', 'resilience', 'adaptability'),
    ],
  },
  {
    text: 'A friend challenges you to a game you’ve never played.',
    answers: [
      answer('Attack from the first turn and learn on the way', 'aggression', 'instinct'),
      answer('Copy their best move and use it on them', 'adaptability', 'precision'),
      answer('Lose a round or two. I’ll outlast them', 'resilience', 'adaptability'),
      answer('Read every rule, then set up one good move', 'control', 'precision'),
    ],
  },
  {
    text: 'A river blocks your path.',
    answers: [
      answer('Jump in. How deep can it be?', 'instinct', 'aggression'),
      answer('Find the narrowest point and cross there', 'precision', 'adaptability'),
      answer('Try a raft, a rope and a bridge until one works', 'versatility', 'aggression'),
      answer('Talk the ferryman into a free ride', 'control', 'instinct'),
    ],
  },
  {
    text: 'What’s in your bag for a long trip?',
    answers: [
      answer('One good tool I know inside out', 'precision', 'adaptability'),
      answer('A little of everything', 'versatility', 'aggression'),
      answer('Spare food, spare water, spare shoes', 'resilience', 'adaptability'),
      answer('Cards, snacks and a speaker', 'instinct', 'control'),
    ],
  },
  {
    text: 'Someone talks over you.',
    answers: [
      answer('Talk louder', 'aggression', 'versatility'),
      answer('Let them finish, then use their own words', 'adaptability', 'precision'),
      answer('Go quiet until they notice', 'control', 'precision'),
      answer('Say the first thing that comes to mind', 'instinct', 'aggression'),
    ],
  },
  {
    text: 'A storm knocks out the lights.',
    answers: [
      answer('Start a story game by candlelight', 'control', 'instinct'),
      answer('Go outside to watch it up close', 'aggression', 'versatility'),
      answer('Hand out the candles I’d already packed', 'precision', 'control'),
      answer('Sleep. It will pass', 'resilience', 'adaptability'),
    ],
  },
  {
    text: 'Your plan falls apart halfway.',
    answers: [
      answer('Push harder and finish it anyway', 'aggression', 'instinct'),
      answer('Keep what still works and change the rest', 'adaptability', 'resilience'),
      answer('Find the exact step that broke', 'control', 'precision'),
      answer('Move on to plan B. Or C. Or D', 'versatility', 'aggression'),
    ],
  },
  {
    text: 'How do you like to win?',
    answers: [
      answer('With one clean move', 'precision', 'adaptability'),
      answer('With everyone still laughing', 'control', 'instinct'),
      answer('With something even I didn’t see coming', 'instinct', 'aggression'),
      answer('By being the last one standing', 'resilience', 'adaptability'),
    ],
  },
]
