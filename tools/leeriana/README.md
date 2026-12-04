# tools/leeriana

Tools for the writing page, `android/app/src/main/assets/leeriana.html`. Readfeed (`index.html`) shows that page in a frame behind its Write button.

The page is one file of about 680 `<script>` and `<style>` blocks, laid down layer by layer. Most blocks are packed: brotli, then base85, inside a one-line script that unpacks itself in place as the page loads. Every block has an id. `BLOCKS.md` lists them all in page order.

## Files

| file | what it is |
| --- | --- |
| `blocks.js` | Reads and writes the page's blocks: list, get, put, all, map, rename. |
| `governor.js` | The source of the page's first block, `lr-governor`. Edit it here, then put it into the page. |
| `profile.js` | Measures the page inside Readfeed: load, idle, and shut. Needs Playwright. |
| `BLOCKS.md` | The block map. Generated: `node tools/leeriana/blocks.js map <page> tools/leeriana/BLOCKS.md`. |
| `CHAPTER-MODE.md` | The buildable spec of Chapter mode in the Chop Shop (block `lr-v467`): tokens, parts, the three touch surfaces, gestures, hooks, checks. |
| `chapter-test.js` | The checks of that spec, in a real browser with touch input. Needs Playwright. |

## Changing a block

    PAGE=android/app/src/main/assets/leeriana.html
    node tools/leeriana/blocks.js get $PAGE lk-keys > /tmp/lk-keys.js      # read one block
    # edit /tmp/lk-keys.js
    node --check /tmp/lk-keys.js
    node tools/leeriana/blocks.js put $PAGE lk-keys /tmp/lk-keys.js        # write it back
    node tools/leeriana/blocks.js map $PAGE tools/leeriana/BLOCKS.md       # refresh the map

The governor is put the same way: `node tools/leeriana/blocks.js put $PAGE lr-governor tools/leeriana/governor.js`.

A new layer goes at the end of the page as its own block with its own id. Give it one prefix and keep it: `lr-` for the page's own layers, `lk-` for the keys, `ss-` for Star Seeker, `wf-` for Wayfinder, `lb-` for the book tools.

## The governor (`lr-governor`)

The page's layers each brought their own timers, observers and frame loops. Before the governor, an untouched page made about 4,000 DOM writes and 87,000 forced layouts every ten seconds, and a shut page went on working at full cost. The governor is the one place that holds this down. It runs first and does two things.

- **Quiet.** A write that changes nothing is dropped: `setAttribute` with the value already there, `classList.add` of a class already on, `title`, `hidden`, `className`, `textContent` set to what they hold. Layers that polled and rewrote the same labels no longer wake each other's observers.
- **Away.** While the page is not shown (Readfeed has shut it, or the app is in the background) and it is silent, its timers and frames are held. They run again the moment the page is shown. Sound is never cut: a page that is speaking, playing or sounding stays awake.

Every amount is in `CFG` at the top of `governor.js`. `CFG.ON = false` turns it all off. `window.LeerianaGovernor.stats()` says what it has done. A layer that must stay awake without making a sound registers itself: `LeerianaGovernor.keep(() => busy)`.

Rules for new layers, so the governor has little to do:

1. Do not poll to re-apply what you already applied. Listen for the change, or compare before you write.
2. A frame loop asks for the next frame only while it has something to draw.
3. Two layers that both place the same element agree on one order (check, then move), or they will move it back and forth forever.

## Measuring

    node tools/leeriana/profile.js after /tmp                      # the page as it stands
    PAGE=/tmp/old-leeriana.html node tools/leeriana/profile.js before /tmp

The CPU is slowed four times by default (`THROTTLE`). `TOUCH=1` presses one key first, which starts the page's background loop, so the shut page is measured the way it is after real use.
