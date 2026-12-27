import { endHush, linger, playAlone, playFile, silence } from '../../../sound/sound'

/* The fight's sounds, all of them files from src/sound/files. */

export const createSound = () => {
  let on = true
  return {
    /** Plays a file so that it lands in `wait` seconds. Returns whether it is heard. */
    playFile: (file: string, gain?: number, wait = 0) => on && playFile(file, wait, gain),
    /** The same, while everything else fades out around it. */
    playAlone: (file: string, gain?: number, wait = 0) => on && playAlone(file, wait, gain),
    endHush,
    silence,
    /** Keeps these loops going and lets the others fade. */
    linger: (levels: Record<string, number>) => linger(on ? levels : {}),
    mute: (muted: boolean) => {
      on = !muted
      if (muted) linger({})
    },
    stop: () => {
      endHush()
      linger({})
    },
  }
}
export type SoundKit = ReturnType<typeof createSound>
