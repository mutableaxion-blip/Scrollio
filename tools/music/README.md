# Music: Leeriana's Loop ➰ and Call of the Guardian 🙏 (Readfeed 252)

Two pieces of music, one switch.

- **Leeriana's Loop ➰** is the music as it was (`#leeriana-bg-music`, an `<audio loop>`).
- **Call of the Guardian 🙏** is the opening of "Ocean of Souls" (E4 Bloom), looped: from its first note (1.09 s) to 54.47 s. That is 53.374 s, packed as 48 kHz Ogg Opus in `#guardian-pack` (base64, about 1.15 MB in the page).

## Where to choose

- The volume button's popover: the chip after **music** shows ➰ or 🙏; a tap switches.
- **Each sound** (a hold on the volume button): two chips under the music row.

The choice is kept under `readfeed-music-track`. The music switch, the volume and the music's own slider work the same for both.

## How the Guardian loops

- **The seam.** Near 55 s the song does not come back to its opening (it goes quiet after 54.3 s). So the end was matched to the place where the song itself leads back into the opening: the quiet before 28.7 s. The loop's last 0.35 s blend into that lead-in. Its first 1.2 s are the opening as it sounds after a phrase, fading (raised cosine) into the clean first note. The jump at the seam is 0.0013, against a typical step of 0.0154.
- **Playing.** An `<audio>` element pauses for a moment where it loops, so the Guardian plays through Web Audio (`AudioBufferSourceNode`, `loop`), which loops to the sample. The context runs at 48 kHz (`MUSIC.RATE`), so the buffer is not resampled and the loop's ends meet exactly.
- **One switch.** While the Guardian is chosen, the music element's own `play`, `pause`, `volume` and `muted` lead to it, so every switch and slider that moved the music moves the Guardian. Back on the Loop, they are removed. `paused` is left alone: the drum, whose beats are Leeriana's Loop's, keeps its own clock with the Guardian.

`window.ReadfeedMusic = { settings, set, tracks, state }`.

## Test

| file | what it is |
| --- | --- |
| `music-test.js` | 9 checks (M1–M9): the doors and the pack, the popover chip and the chips under the music row, the Guardian playing (2,561,952 samples at 48 kHz, the old music silent), the slider, the switch, back to the Loop, the choice kept across a reload (a first touch starts it), the seam no bigger than an ordinary step, no errors. Chromium runs with autoplay allowed. |

    NODE_PATH=/opt/node22/lib/node_modules node tools/music/music-test.js /tmp/music 412 900 2

How it sounds is for ears.
