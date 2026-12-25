# Sound files

Put MP3 files here under the names in the owner's sound guide, such as `enten.mp3` or `card-riposte.mp3`.
The site picks them up at the next build. On the site, a sound without a file keeps the one made in the browser, if it has one. The Endless Trial only plays files.

A loop (`…-loop.mp3` or `…-loop-2.mp3`, or `…-linger.mp3` for a technique whose effect lasts) has to last a whole number of seconds, followed by half a second of its own beginning.
That way it repeats without a gap, whatever silence the MP3 format adds at the start.

After replacing a file, measure again when it lands and update `src/sound/moments.ts`, so that it still meets its animation.
