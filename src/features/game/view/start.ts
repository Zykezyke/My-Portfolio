import type { Motion } from '../../../powers/motion'
import type { Coach } from '../sim/coach'
import type { Run } from '../sim/types'
import { AUTO, Game, Scale } from './phaser'
import { createSound } from './sound'
import { TrialScene, type Hud } from './TrialScene'

export type { Hud }

export interface TrialOptions {
  parent: HTMLElement
  run: Run
  coach?: Coach
  motion: Motion
  muted: boolean
  held: () => number
  onHud: (hud: Hud) => void
  onTick: (held: number) => void
  onWon: () => void
  onOver: () => void
  onStruggle: () => void
  onFail: () => void
}

/** The most pixels of a fight, so that a large sharp screen doesn't cost several times what others do. */
const PIXELS = 4.2e6
/** Pixels for each of the page's from which the edges of shapes look smooth without the graphics card's help. */
const FINE = 1.5
/** What a device that can't keep up gets, as shares of the usual pixels each way, before anything is left out. */
const SHARES = [1, 0.8, 0.62] as const

/** Starts the game inside `parent`. This file and everything it pulls in load only when a visitor presses play. */
export const startTrial = async ({ parent, muted, ...options }: TrialOptions) => {
  // The damage numbers are drawn in this font
  await document.fonts.load("800 36px 'Sofia Sans Extra Condensed Variable'", '0123456789').catch(() => [])
  const sound = createSound()
  sound.start()
  sound.mute(muted)
  /** How far down `SHARES` this device is, and whether it has had its second chance: it may only have been busy for a moment. */
  let coarse = 0
  let retried = false
  const scene = new TrialScene({
    ...options,
    sound,
    onStruggle: () => {
      if (coarse === SHARES.length - 1) return options.onStruggle()
      coarse++
      fit()
    },
    onEase: () => {
      if (!coarse || retried) return
      retried = true
      coarse = 0
      fit()
    },
  })

  /** Canvas pixels per CSS pixel. Fewer when the visitor's motion setting asks for less work. */
  const sharpness = (motion: Motion) => {
    const area = Math.max(1, parent.clientWidth * parent.clientHeight)
    return SHARES[coarse]! * Math.min(window.devicePixelRatio || 1, motion === 'full' ? 2 : 1.25, Math.sqrt(PIXELS / area))
  }
  let motion = options.motion
  const size = () => {
    const k = sharpness(motion)
    return [Math.max(2, Math.round(parent.clientWidth * k)), Math.max(2, Math.round(parent.clientHeight * k))] as const
  }
  const [width, height] = size()
  const game = new Game({
    type: AUTO,
    parent,
    width,
    height,
    backgroundColor: '#141519',
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Scale.NONE },
    // Phaser would even out the time between frames, and run in slow motion for two seconds after every hitch
    fps: { smoothStep: false },
    // One picture at a time: choosing between sixteen for every pixel costs more than the extra calls
    render: { antialias: true, antialiasGL: sharpness(motion) < FINE, maxTextures: 1, powerPreference: 'high-performance' },
    scene,
  })
  const fit = () => {
    const [w, h] = size()
    if (w !== game.scale.width || h !== game.scale.height) game.scale.resize(w, h)
  }
  const watcher = new ResizeObserver(fit)
  watcher.observe(parent)

  return {
    play: (run: Run) => scene.play(run),
    pause: (paused: boolean) => {
      if (paused) {
        sound.linger({})
        game.loop.sleep()
      }
      else game.loop.wake()
    },
    setMotion: (next: Motion) => {
      // Each starts out sharp, and is judged by itself
      if (next !== motion) {
        coarse = 0
        retried = false
      }
      motion = next
      scene.setMotion(next)
      fit()
    },
    mute: sound.mute,
    stop: () => {
      watcher.disconnect()
      sound.stop()
      game.destroy(true)
    },
  }
}
export type Trial = Awaited<ReturnType<typeof startTrial>>
