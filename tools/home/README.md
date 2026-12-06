# The opening board: the Pool

Readfeed opens on a board that sets the mix of the feed (the Squares, round 55 on). Since round 234 its first look is the **Pool**: one open
lava pool in which every family of lines is a drop of wax, its size its share of the feed. The Menu still offers Squares, Rows and Mixed.

- Truth is a heavier warm wax that sits low; Meaning a lighter cool wax that floats. The two never merge and trade heat where they touch.
- Each family moves the way its kind does and acts on the drops near it (the round 234 banner over `POOL` in `index.html` lists them all).
- Tap grows, hold shrinks to off (a dashed ring a tap brings back), double-tap opens the smaller drops inside, drag a drop into the others,
  throw it out of the glass to hide it. A touched drop's name and share show for a moment, with threads to the drops it acts on.
- The sizes are the Squares' own (`sq.f`, hidden, clocks), so the feed is drawn the same way whichever look is on.

`pool-test.js` opens the app in Chromium and checks the pool and its gestures (30 checks). Pass a path to save a screenshot.

`burst-test.js` (Readfeed 201): a drop thrown out of the pool bursts (a flash, three rings, 44 droplets and a jolt of the glass) and the phone gives the epic buzz: a swell that quickens, one 340 ms hit, a crackle that dies away (7 checks). The page keeps every other haptic off (`HAPTICS.ON false`); `HAPTICS.BURST` lets this one through, and `POOL.BURST` holds the look and the pattern.

Round 235: while a drop is touched (tap, hold or drag), its name and share show in the header between Feed and the buttons, and fade a few seconds after the touch ends.
