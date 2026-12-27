/*
 * The parts of Phaser the game draws with. All of it is almost three times the download, most of that for
 * things the game doesn't use: physics, tilemaps, tweens, particles, sound, input and text.
 * Its files find each other by being loaded, so a new kind of object (`this.add.…`) needs its factory
 * here, and a new scene tool (`this.tweens`, `this.time`, `this.load`) its plugin.
 */
import 'phaser/src/polyfills/requestVideoFrame'
import 'phaser/src/events/EventEmitter'
import 'phaser/src/gameobjects/DisplayList'
import 'phaser/src/gameobjects/UpdateList'
import 'phaser/src/gameobjects/GameObjectCreator'
import 'phaser/src/gameobjects/graphics/GraphicsFactory'
import 'phaser/src/gameobjects/image/ImageFactory'
import 'phaser/src/gameobjects/shape/rectangle/RectangleFactory'
import 'phaser/src/gameobjects/rope/RopeFactory'
import 'phaser/src/gameobjects/tilesprite/TileSpriteFactory'
import 'phaser/src/cameras/2d'
import 'phaser/src/scene/ScenePlugin'
import game from 'phaser/src/core/Game'
import scale from 'phaser/src/scale'
import scene from 'phaser/src/scene/Scene'
import { AUTO } from 'phaser/src/const'

type Phaser = typeof import('phaser')

export { AUTO }
export const Game: Phaser['Game'] = game
export const Scale: Phaser['Scale'] = scale
export const Scene: Phaser['Scene'] = scene
