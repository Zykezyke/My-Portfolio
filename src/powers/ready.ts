import { whenLoaded } from '../sound/sound'

/* What a page waits for before its opening plays, so that nothing arrives halfway through it. */

/** Milliseconds after which it plays with what there is, so that no connection keeps anyone out. Matches motion.css. */
export const LONGEST = 6000

const onScreen = (el: Element) => {
  const { top, bottom } = el.getBoundingClientRect()
  return bottom > 0 && top < window.innerHeight
}

/** Resolves once the fonts, the pictures on screen and the opening's sounds are there, along with `others`. */
export const whenReady = (sounds: () => readonly string[], ...others: readonly Promise<unknown>[]) => {
  const all = async () => {
    // The browser asks for the fonts as it first lays out the page
    await new Promise(requestAnimationFrame)
    const pictures = [...document.images].filter(onScreen).map((image) => image.decode())
    await Promise.allSettled([document.fonts.ready, whenLoaded(sounds()), ...pictures, ...others])
  }
  return Promise.race([all(), new Promise<void>((resolve) => window.setTimeout(resolve, LONGEST))])
}
