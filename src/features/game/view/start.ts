import type { Motion } from '../../../powers/motion'
import type { Run } from '../sim/types'
import { AUTO, Game, Scale } from './phaser'
import { createSound } from './sound'
import { TrialScene, type Hud } from './TrialScene'

export type { Hud }

export interface TrialOptions {
  parent: HTMLElement
  run: Run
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

/** Starts the game inside `parent`. This file and everything it pulls in load only when a visitor presses play. */
export const startTrial = async ({ parent, muted, ...options }: TrialOptions) => {
  // The damage numbers are drawn in this font
  await document.fonts.load("800 36px 'Sofia Sans Extra Condensed Variable'", '0123456789').catch(() => [])
  const sound = createSound()
  sound.start()
  sound.mute(muted)
  const scene = new TrialScene({ ...options, sound })

  /** Canvas pixels per CSS pixel. Fewer when the visitor's motion setting asks for less work. */
  const sharpness = (motion: Motion) => Math.min(window.devicePixelRatio || 1, motion === 'full' ? 2 : 1.25)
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
    render: { antialias: true, powerPreference: 'high-performance' },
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
