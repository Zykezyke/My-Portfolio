/* Leaderboard names are picked from these words rather than typed, so nobody's real name, contact
   details or insults end up on the page. */

const first = ['Amber', 'Ashen', 'Brave', 'Bronze', 'Calm', 'Crimson', 'Distant', 'Drifting', 'Early', 'Fabled', 'Gentle', 'Gilded', 'Hidden', 'Hollow', 'Humble', 'Idle', 'Iron', 'Jade', 'Keen', 'Late', 'Lone', 'Loyal', 'Muted', 'Nimble', 'Pale', 'Patient', 'Quiet', 'Restless', 'Roaming', 'Rustling', 'Silver', 'Sleepless', 'Steady', 'Sudden', 'Tireless', 'Twilight', 'Velvet', 'Wandering', 'Wild', 'Winter']
const last = ['Badger', 'Bamboo', 'Beetle', 'Bell', 'Boulder', 'Brook', 'Cedar', 'Comet', 'Crane', 'Cricket', 'Ember', 'Falcon', 'Fern', 'Finch', 'Fox', 'Gale', 'Hare', 'Harbor', 'Heron', 'Ink', 'Kettle', 'Lantern', 'Lotus', 'Lynx', 'Maple', 'Marsh', 'Moth', 'Otter', 'Pebble', 'Pine', 'Plum', 'Raven', 'Reed', 'River', 'Sparrow', 'Thistle', 'Tide', 'Tiger', 'Willow', 'Wolf']

const any = (words: string[]) => words[Math.floor(Math.random() * words.length)]!

export const newName = () => `${any(first)} ${any(last)}`

export const isName = (value: unknown): value is string => {
  if (typeof value !== 'string') return false
  const words = value.split(' ')
  return words.length === 2 && first.includes(words[0]!) && last.includes(words[1]!)
}
