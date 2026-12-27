/* After the cut that goes through the screen, the player's or The Peerless One's, nothing happens at first. Everything
   stands still while the sword is slowly put away, and only once it is home does the cut take effect. */

/** Ticks from the cut until the point finds the scabbard, the blade is home, and what was cut comes apart. */
export const SHEATHING = { starts: 26, home: 88, lands: 98 } as const
