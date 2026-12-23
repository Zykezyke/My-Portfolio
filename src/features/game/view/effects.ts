import type { GameObjects, Scene } from 'phaser'

export interface Effect {
  key: string
  x: number
  /** Down is positive here: these are screen directions in world units. */
  y: number
  /** Seconds. 0 is for this frame only. */
  life: number
  /** Size at the start and end, as a multiple of the picture's own size. */
  from?: number
  to?: number
  /** Stretch sideways or upwards. */
  wide?: number
  tall?: number
  alpha?: number
  /** Share of its life after which it starts to fade. */
  fade?: number
  rotate?: number
  spin?: number
  vx?: number
  vy?: number
  gravity?: number
  flip?: boolean
  depth?: number
  delay?: number
  originX?: number
  originY?: number
  tint?: number
}

/** Short-lived pictures: slashes, smoke, sparks, numbers. They are reused rather than created anew. */
export const createEffects = (scene: Scene, pictureScale: (key: string) => number) => {
  const pool: { image: GameObjects.Image; e: Effect; age: number; seen: boolean }[] = []
  const live: typeof pool = []
  return {
    add: (e: Effect) => {
      if (live.length > 220) return
      const item = pool.pop() ?? { image: scene.add.image(0, 0, e.key), e, age: 0, seen: false }
      item.e = e
      item.seen = false
      item.age = -(e.delay ?? 0)
      item.image.setTexture(e.key).setOrigin(e.originX ?? 0.5, e.originY ?? 0.5).setDepth(e.depth ?? 13).setFlipX(e.flip ?? false).setVisible(false)
      if (e.tint === undefined) item.image.clearTint()
      else item.image.setTint(e.tint)
      live.push(item)
    },
    update: (dt: number) => {
      for (let i = live.length - 1; i >= 0; i--) {
        const item = live[i]!
        const { image, e } = item
        item.age += dt
        if (item.age < 0) continue
        const k = e.life ? item.age / e.life : item.seen ? 1 : 0
        item.seen = true
        if (k >= 1) {
          image.setVisible(false)
          live.splice(i, 1)
          pool.push(item)
          continue
        }
        const out = 1 - (1 - k) ** 3
        const size = ((e.from ?? 1) + ((e.to ?? e.from ?? 1) - (e.from ?? 1)) * out) * pictureScale(e.key)
        const fade = e.fade ?? 0.5
        image
          .setVisible(true)
          .setPosition(e.x + (e.vx ?? 0) * item.age, e.y + (e.vy ?? 0) * item.age + ((e.gravity ?? 0) * item.age ** 2) / 2)
          .setScale(size * (e.wide ?? 1), size * (e.tall ?? 1))
          .setRotation((e.rotate ?? 0) + (e.spin ?? 0) * item.age)
          .setAlpha((e.alpha ?? 1) * (k < fade ? 1 : 1 - (k - fade) / (1 - fade)))
      }
    },
    clear: () => {
      for (const item of live.splice(0)) {
        item.image.setVisible(false)
        pool.push(item)
      }
    },
  }
}
export type Effects = ReturnType<typeof createEffects>
