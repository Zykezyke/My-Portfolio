import type { Trait } from './result'

/** One to three traits, strongest first. */
export type Leans = readonly [Trait] | readonly [Trait, Trait] | readonly [Trait, Trait, Trait]

export interface Answer {
  text: string
  leans: Leans
}

export interface Question {
  text: string
  answers: readonly [Answer, Answer, Answer, Answer]
}

/** Every answer is worth 6 points. The fewer traits it leans on, the more each of them gets. */
const SHARES = { 1: [6], 2: [4, 2], 3: [3, 2, 1] } as const

/** What an answer adds, as pairs of a trait and its points. */
export const gains = ({ leans }: Answer) => leans.map((trait, i) => [trait, SHARES[leans.length][i]!] as const)

/** How many questions a visitor gets out of the pool. */
export const ROUND = 10

const answer = (text: string, ...leans: Leans): Answer => ({ text, leans })

/** No two answers to a question lean on the same set of traits. */
export const pool: readonly Question[] = [
  {
    text: 'You arrive at a festival with no plan. What comes first?',
    answers: [
      answer('Follow the music and bring everyone along', 'instinct', 'control', 'versatility'),
      answer('Walk the whole street once, then choose', 'precision', 'control', 'adaptability'),
      answer('One thing from every stall', 'versatility', 'aggression'),
      answer('A good place to sit. The night is long', 'resilience', 'adaptability', 'instinct'),
    ],
  },
  {
    text: 'A friend challenges you to a game you’ve never played.',
    answers: [
      answer('Attack from the first turn and learn on the way', 'aggression', 'instinct', 'resilience'),
      answer('Copy their best move and use it on them', 'adaptability', 'precision'),
      answer('Lose a round or two. I’ll outlast them', 'resilience'),
      answer('Read every rule, then set up one good move', 'control', 'precision', 'aggression'),
    ],
  },
  {
    text: 'A river blocks your path.',
    answers: [
      answer('Jump in. How deep can it be?', 'instinct', 'aggression'),
      answer('Find the narrowest point and cross there', 'precision', 'adaptability', 'versatility'),
      answer('Try a raft, a rope and a bridge until one works', 'versatility', 'aggression', 'control'),
      answer('Talk the ferryman into a free ride', 'control', 'instinct', 'versatility'),
    ],
  },
  {
    text: 'What’s in your bag for a long trip?',
    answers: [
      answer('One good tool I know inside out', 'precision'),
      answer('A little of everything', 'versatility', 'adaptability', 'control'),
      answer('Spare food, spare water, spare shoes', 'resilience', 'adaptability', 'control'),
      answer('Cards, snacks and a speaker', 'instinct', 'control', 'versatility'),
    ],
  },
  {
    text: 'Someone talks over you.',
    answers: [
      answer('Talk louder', 'aggression', 'versatility', 'control'),
      answer('Let them finish, then use their own words', 'adaptability', 'precision', 'versatility'),
      answer('Go quiet until they notice', 'control'),
      answer('Say the first thing that comes to mind', 'instinct', 'aggression', 'resilience'),
    ],
  },
  {
    text: 'A storm knocks out the lights.',
    answers: [
      answer('Start a story game by candlelight', 'control', 'instinct', 'versatility'),
      answer('Go outside to watch it up close', 'aggression', 'instinct'),
      answer('Hand out the candles I’d already packed', 'precision', 'control', 'resilience'),
      answer('Sleep. It will pass', 'resilience', 'adaptability', 'instinct'),
    ],
  },
  {
    text: 'Your plan falls apart halfway.',
    answers: [
      answer('Push harder and finish it anyway', 'aggression', 'resilience'),
      answer('Keep what still works and change the rest', 'adaptability', 'resilience', 'versatility'),
      answer('Find the exact step that broke', 'control', 'precision', 'aggression'),
      answer('Move on to plan B. Or C. Or D', 'versatility'),
    ],
  },
  {
    text: 'How do you like to win?',
    answers: [
      answer('With one clean move', 'precision'),
      answer('With everyone still laughing', 'control', 'instinct', 'versatility'),
      answer('With something even I didn’t see coming', 'instinct', 'aggression', 'resilience'),
      answer('By being the last one standing', 'resilience', 'adaptability'),
    ],
  },
  {
    text: 'You reach a locked door.',
    answers: [
      answer('Kick it', 'aggression'),
      answer('Look for the key. There is always a key', 'precision', 'resilience', 'control'),
      answer('Try every window', 'versatility', 'adaptability', 'aggression'),
      answer('Knock, and talk my way in', 'control', 'instinct'),
    ],
  },
  {
    text: 'You’re in charge of the group photo.',
    answers: [
      answer('Line everyone up by height', 'control', 'precision'),
      answer('Take ten and pick the best one', 'versatility', 'resilience', 'precision'),
      answer('Start the timer and dive in at the last second', 'instinct', 'adaptability', 'aggression'),
      answer('Shout “now” and press the button', 'aggression', 'instinct', 'control'),
    ],
  },
  {
    text: 'The menu is in a language you can’t read.',
    answers: [
      answer('Point at something and hope', 'instinct'),
      answer('Order what the next table is having', 'adaptability', 'instinct', 'precision'),
      answer('Ask what every dish is', 'precision', 'control', 'resilience'),
      answer('One of each, please', 'versatility', 'aggression', 'control'),
    ],
  },
  {
    text: 'You overslept and you’re late.',
    answers: [
      answer('Run', 'aggression', 'resilience'),
      answer('Find a faster route', 'adaptability', 'precision', 'versatility'),
      answer('Call ahead and move the start', 'control', 'adaptability'),
      answer('Walk in late as if it were planned', 'instinct', 'resilience', 'versatility'),
    ],
  },
  {
    text: 'The puzzle is missing its last piece.',
    answers: [
      answer('Turn the house upside down until I find it', 'resilience', 'aggression', 'precision'),
      answer('Cut a new piece from the box', 'adaptability', 'versatility', 'precision'),
      answer('Frame it as it is', 'instinct', 'adaptability'),
      answer('Blame someone, then ask them to look', 'control', 'aggression', 'instinct'),
    ],
  },
  {
    text: 'A snowball fight breaks out.',
    answers: [
      answer('Build a wall first', 'resilience', 'control', 'precision'),
      answer('Charge', 'aggression', 'instinct', 'resilience'),
      answer('One perfect throw from far away', 'precision'),
      answer('Join one side, then the other', 'versatility', 'control', 'adaptability'),
    ],
  },
  {
    text: 'The line is very long.',
    answers: [
      answer('Wait. It moves eventually', 'resilience'),
      answer('Work out which line is fastest', 'precision', 'control', 'adaptability'),
      answer('Make friends with everyone in it', 'instinct', 'versatility', 'control'),
      answer('Come back at a better time', 'adaptability', 'precision'),
    ],
  },
  {
    text: 'Someone hands you a microphone.',
    answers: [
      answer('Say whatever comes out', 'instinct'),
      answer('One good line, then hand it back', 'precision', 'control', 'aggression'),
      answer('Get the whole room singing', 'control', 'aggression', 'instinct'),
      answer('Pass it on before anyone looks', 'adaptability', 'resilience'),
    ],
  },
  {
    text: 'You’re cooking without a recipe.',
    answers: [
      answer('Taste, adjust, taste again', 'adaptability', 'instinct', 'precision'),
      answer('Throw in everything I like', 'versatility', 'aggression'),
      answer('Make the dish I’ve made a hundred times', 'precision', 'resilience'),
      answer('Give everyone in the kitchen a job', 'control'),
    ],
  },
  {
    text: 'A stray cat follows you home.',
    answers: [
      answer('Name it on the spot', 'instinct', 'adaptability'),
      answer('Sit still until it comes closer', 'resilience', 'control', 'precision'),
      answer('Offer it three kinds of snack', 'versatility', 'adaptability', 'control'),
      answer('Race it to the door', 'aggression', 'versatility', 'instinct'),
    ],
  },
  {
    text: 'It’s the first day of a group project.',
    answers: [
      answer('Split up the work', 'control', 'precision', 'adaptability'),
      answer('Start building right away', 'aggression', 'versatility', 'instinct'),
      answer('Take the part nobody wants', 'resilience', 'adaptability', 'aggression'),
      answer('Do a bit of every part', 'versatility'),
    ],
  },
  {
    text: 'You’re lost in a new city.',
    answers: [
      answer('Walk towards whatever looks interesting', 'instinct', 'versatility'),
      answer('Climb somewhere high and look around', 'precision', 'control', 'instinct'),
      answer('Keep walking. It has to end somewhere', 'resilience', 'aggression'),
      answer('Ask three people and compare', 'adaptability', 'versatility', 'control'),
    ],
  },
  {
    text: 'You keep losing to the same boss.',
    answers: [
      answer('Learn its moves one by one', 'precision', 'adaptability', 'resilience'),
      answer('Hit it faster', 'aggression'),
      answer('Change my whole setup', 'versatility', 'adaptability', 'control'),
      answer('Try again until it falls', 'resilience', 'aggression', 'instinct'),
    ],
  },
  {
    text: 'You knock over a vase.',
    answers: [
      answer('Glue every piece back where it was', 'precision', 'resilience', 'control'),
      answer('Turn the pieces into something new', 'adaptability', 'versatility', 'instinct'),
      answer('Own up before anyone asks', 'aggression', 'resilience'),
      answer('Put a plant in front of it', 'control', 'instinct'),
    ],
  },
  {
    text: 'You have a free afternoon.',
    answers: [
      answer('Start three new hobbies', 'versatility', 'instinct', 'aggression'),
      answer('Get one small thing exactly right', 'precision'),
      answer('Do nothing, properly', 'resilience', 'adaptability'),
      answer('Call everyone and make a plan', 'control', 'instinct', 'aggression'),
    ],
  },
  {
    text: 'A stranger gives you a treasure map.',
    answers: [
      answer('Leave right now', 'aggression', 'instinct', 'adaptability'),
      answer('Check the map for mistakes', 'precision', 'control'),
      answer('Put together a crew', 'control', 'versatility', 'instinct'),
      answer('Pack for a whole week', 'resilience'),
    ],
  },
  {
    text: 'It’s board game night and you’re in last place.',
    answers: [
      answer('Make a deal with whoever is second', 'control', 'adaptability', 'versatility'),
      answer('Bet everything on one turn', 'aggression'),
      answer('Play for the funniest ending', 'instinct', 'versatility', 'adaptability'),
      answer('Hold on and wait for a mistake', 'resilience', 'precision', 'control'),
    ],
  },
  {
    text: 'There’s a wasp in the room.',
    answers: [
      answer('Open the window and wait', 'resilience', 'control', 'adaptability'),
      answer('One swing with a newspaper', 'precision', 'aggression'),
      answer('Move out. It’s the wasp’s room now', 'adaptability'),
      answer('Wave my arms around', 'instinct', 'aggression', 'versatility'),
    ],
  },
  {
    text: 'You need a gift by tomorrow.',
    answers: [
      answer('The exact thing they mentioned once', 'precision', 'adaptability', 'control'),
      answer('A box full of small things', 'versatility'),
      answer('Whatever makes me laugh in the shop', 'instinct', 'versatility', 'aggression'),
      answer('Something that will last for years', 'resilience', 'precision'),
    ],
  },
  {
    text: 'The dance floor is empty.',
    answers: [
      answer('Go first', 'aggression', 'instinct'),
      answer('Drag two friends along', 'control', 'instinct', 'aggression'),
      answer('Wait for the right song', 'precision', 'control', 'resilience'),
      answer('Copy whoever dances best', 'adaptability', 'versatility', 'precision'),
    ],
  },
  {
    text: 'Nobody can agree on a film.',
    answers: [
      answer('Press play on my pick', 'aggression', 'control', 'versatility'),
      answer('Hold a vote', 'control', 'precision', 'adaptability'),
      answer('The one with the best poster', 'instinct'),
      answer('Watch three trailers first', 'versatility', 'adaptability', 'precision'),
    ],
  },
  {
    text: 'The path down the hill is all mud.',
    answers: [
      answer('Small, steady steps', 'precision', 'resilience', 'control'),
      answer('Slide down on purpose', 'instinct', 'aggression', 'versatility'),
      answer('Go around', 'adaptability'),
      answer('Tie everyone together with a rope', 'control', 'resilience'),
    ],
  },
  {
    text: 'A genie offers you one wish.',
    answers: [
      answer('More time', 'resilience', 'control', 'adaptability'),
      answer('To be a little good at everything', 'versatility'),
      answer('I’ll save it until I need it', 'control', 'precision'),
      answer('The first thing that pops into my head', 'instinct', 'aggression', 'adaptability'),
    ],
  },
  {
    text: 'The tide is coming for your sandcastle.',
    answers: [
      answer('Dig a moat', 'control', 'resilience', 'precision'),
      answer('Build it bigger', 'aggression'),
      answer('Start again further up the beach', 'adaptability', 'resilience', 'versatility'),
      answer('See what the waves make of it', 'instinct', 'adaptability', 'versatility'),
    ],
  },
  {
    text: 'You unbox a new gadget.',
    answers: [
      answer('Read the manual, all of it', 'precision', 'resilience'),
      answer('Press every button', 'instinct', 'versatility', 'aggression'),
      answer('Set it up just like my old one', 'control', 'resilience', 'precision'),
      answer('Learn each part when I need it', 'adaptability'),
    ],
  },
  {
    text: 'Someone is faster than you.',
    answers: [
      answer('Train until they aren’t', 'resilience', 'aggression', 'precision'),
      answer('Find a shortcut', 'adaptability', 'precision', 'control'),
      answer('Challenge them to something else', 'versatility', 'control', 'aggression'),
      answer('Run my own race', 'resilience', 'instinct'),
    ],
  },
  {
    text: 'Your kite won’t fly.',
    answers: [
      answer('Run harder', 'aggression', 'resilience', 'instinct'),
      answer('Shorten the string bit by bit', 'precision', 'adaptability'),
      answer('Wait for the wind', 'resilience', 'control'),
      answer('Call it a flag', 'versatility', 'instinct', 'adaptability'),
    ],
  },
  {
    text: 'It’s your turn at karaoke.',
    answers: [
      answer('The loudest song they have', 'aggression', 'versatility', 'control'),
      answer('The one I’ve practiced', 'precision'),
      answer('A duet with whoever is most nervous', 'control', 'adaptability', 'instinct'),
      answer('A song in a language I don’t speak', 'versatility', 'instinct', 'resilience'),
    ],
  },
  {
    text: 'The cave ahead is a little too quiet.',
    answers: [
      answer('Shout into it', 'aggression', 'instinct'),
      answer('Stand still and listen', 'precision', 'instinct', 'control'),
      answer('Bring a lamp, a rope and chalk', 'versatility', 'resilience', 'precision'),
      answer('Wait outside for whatever lives there', 'control', 'resilience', 'aggression'),
    ],
  },
  {
    text: 'Your umbrella breaks in the rain.',
    answers: [
      answer('Get wet. It’s only water', 'resilience', 'instinct'),
      answer('My bag will do', 'adaptability', 'versatility', 'instinct'),
      answer('Share a doorway until it stops', 'control', 'adaptability', 'resilience'),
      answer('Sprint', 'aggression'),
    ],
  },
  {
    text: 'A duel begins.',
    answers: [
      answer('Strike first', 'aggression'),
      answer('Wait for their move and answer it', 'precision', 'adaptability', 'control'),
      answer('Kick up some dust', 'instinct', 'versatility', 'adaptability'),
      answer('Take the first hit and learn from it', 'resilience', 'adaptability'),
    ],
  },
  {
    text: 'You’re loading a moving van.',
    answers: [
      answer('Every box has its place', 'precision', 'control'),
      answer('Heaviest things first', 'aggression', 'resilience', 'control'),
      answer('Whatever fits, wherever it fits', 'adaptability', 'instinct', 'versatility'),
      answer('As many trips as it takes', 'resilience'),
    ],
  },
  {
    text: 'One clue doesn’t fit the case.',
    answers: [
      answer('Follow that clue', 'instinct', 'precision', 'adaptability'),
      answer('Throw out the theory', 'adaptability', 'aggression'),
      answer('Lay out every fact again', 'precision', 'control', 'resilience'),
      answer('Chase three theories at once', 'versatility'),
    ],
  },
  {
    text: 'You get a small garden.',
    answers: [
      answer('One bonsai, trimmed every day', 'precision', 'resilience', 'control'),
      answer('Wildflowers everywhere', 'instinct', 'versatility'),
      answer('Things I can eat all year', 'resilience', 'adaptability', 'versatility'),
      answer('A maze', 'control'),
    ],
  },
  {
    text: 'You’re teaching a friend something new.',
    answers: [
      answer('Show them once, slowly', 'precision', 'adaptability'),
      answer('Throw them straight in', 'aggression', 'instinct', 'resilience'),
      answer('Try new ways until one clicks', 'versatility', 'adaptability', 'resilience'),
      answer('Let them think they worked it out', 'control', 'instinct'),
    ],
  },
  {
    text: 'There’s one slice left.',
    answers: [
      answer('Take it', 'aggression'),
      answer('Cut it into equal pieces', 'precision', 'control', 'adaptability'),
      answer('Trade it for something better', 'control', 'versatility'),
      answer('Rock, paper, scissors', 'instinct', 'aggression', 'versatility'),
    ],
  },
  {
    text: 'A dragon asks you a riddle.',
    answers: [
      answer('Answer with a harder riddle', 'control', 'adaptability', 'versatility'),
      answer('Guess', 'instinct'),
      answer('Ask for time to think', 'resilience', 'precision', 'control'),
      answer('Draw my sword', 'aggression', 'resilience'),
    ],
  },
  {
    text: 'Your train is cancelled.',
    answers: [
      answer('Bus, then bike, then boat', 'versatility', 'aggression', 'adaptability'),
      answer('Wait for the next one', 'resilience'),
      answer('Share a taxi with four strangers', 'control', 'instinct', 'versatility'),
      answer('Walk', 'aggression', 'resilience', 'instinct'),
    ],
  },
  {
    text: 'You’re playing hide and seek.',
    answers: [
      answer('Never the same spot twice', 'adaptability', 'versatility', 'instinct'),
      answer('One perfect spot, and I don’t move', 'resilience', 'precision'),
      answer('Right behind the seeker', 'precision', 'instinct', 'aggression'),
      answer('Tell everyone else where to hide', 'control'),
    ],
  },
  {
    text: 'Your ship sails into a storm.',
    answers: [
      answer('Straight into the waves', 'aggression', 'resilience', 'precision'),
      answer('Take the wheel and give the orders', 'control', 'aggression'),
      answer('Feel the wind and turn with it', 'adaptability', 'instinct', 'control'),
      answer('Fix whatever breaks as it breaks', 'versatility', 'resilience', 'adaptability'),
    ],
  },
  {
    text: 'You have to show a party trick.',
    answers: [
      answer('Something I’ve practiced for weeks', 'precision', 'resilience', 'control'),
      answer('Make it up as I go', 'instinct', 'adaptability'),
      answer('Pull someone out of the audience', 'control', 'instinct', 'aggression'),
      answer('Five quick ones in a row', 'versatility', 'aggression', 'control'),
    ],
  },
  {
    text: 'The credits roll.',
    answers: [
      answer('Stay until the very last name', 'resilience', 'precision', 'adaptability'),
      answer('Start planning the sequel', 'versatility', 'aggression', 'control'),
      answer('Quote it all the way home', 'instinct', 'versatility'),
      answer('Leave just before the crowd', 'precision', 'adaptability'),
    ],
  },
]

/** Ten different questions, preferring ones that were not in `last`. */
export const draw = (last: readonly Question[] = [], random: () => number = Math.random): Question[] => {
  const fresh = pool.filter((question) => !last.includes(question))
  return Array.from({ length: ROUND }, () => fresh.splice(Math.floor(random() * fresh.length), 1)[0]!)
}
