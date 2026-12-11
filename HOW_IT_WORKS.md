# How Atelier works

This is the note I would reread before an interview. It matches the code.

Atelier draws a picture from a seed and a handful of numbers. Nothing is random at draw time. If those numbers do not change, the picture does not change.

## The shape of the program

There are three layers, and only one of them touches the page.

1. **Settings.** A TypeScript union: `CurrentSettings | CompositionSettings | AssemblageSettings | MosaicSettings`. The `algorithm` field says which one you have. The URL code and the UI read and write that object.
2. **Generate.** A pure function. Settings in, an `Artwork` out. An artwork is a background colour plus a list of marks: strokes, rectangles, discs, rings, and arcs. Coordinates are fractions of the canvas, from 0 to 1, so the same list can be painted at 800 pixels or 4096.
3. **Paint.** `paint.ts` walks the marks and calls the Canvas 2D API. Export uses the same painter on a bigger canvas.

The tests import layer 2. They never open a browser. That is the main engineering choice: the interesting behaviour is data, and drawing is a separate step.

```
seed + sliders  →  settings  →  generate()  →  marks  →  canvas / PNG
                                      ↑
                               mulberry32 + simplex noise
```

## What happens when you drag a slider

`main.ts` owns the current settings.

- A slider `input` event updates one number and asks for a redraw on the next animation frame. Dragging quickly still generates at most once per frame.
- `generateArtwork` builds the full mark list immediately. For the default pictures that is well under a tenth of a second.
- If you only changed a number or a palette, the canvas is painted in one go, so it does not flash back to empty.
- If you changed the algorithm, the seed, or hit Randomise, the marks are painted over about 72 frames with `requestAnimationFrame`. It looks like the print is being drawn. `prefers-reduced-motion` skips that and paints once.
- `history.replaceState` writes the settings into the query string. Replace, not push, so the back button is not filled with every slider tick.
- The latest artwork stays in memory. Resizing the window repaints it. It does not roll the generator again.

Randomise does not use the unseeded platform generator. It asks `crypto.getRandomValues` for 8 bytes and turns them into a short seed. After that, the picture is seeded again like any other.

Press `R` to randomise when you are not typing in a field. Present mode hides the controls. `Escape` brings them back.

## The seed

`Math.random()` is a black box. You cannot ask it to repeat yesterday's sequence, so you cannot share a picture or write a test that expects one.

Atelier uses **mulberry32**. It keeps a 32-bit state. Each call mixes that state and returns a float in `[0, 1)`. The state is masked back to 32 bits every step, so a long picture (tens of thousands of calls) does not drift off into imprecise integers.

A seed in the UI is a string, like `maynooth`. **FNV-1a** hashes it to the 32-bit number mulberry32 wants. Each subsystem asks for its own stream:

```ts
stream(seed, 'flow-paths')
stream(seed, 'flow-noise')
```

The channel name is part of the hash, so the streams do not share a sequence. Adding one extra random call inside the path code does not reshuffle the noise, and the other way around. That is worth saying out loud: independent streams keep a change local.

The same idea is used for colour versus layout in Composition, and for placement versus colour in Assemblage.

## Noise

Flow fields and the clustered mosaic need a number that changes smoothly across the page. That is simplex noise. Nearby points get similar values, so a line that follows the noise curves instead of twitching.

The implementation is the standard 2D simplex blend (Gustavson). The permutation table, which decides the gradient at each grid corner, is shuffled with mulberry32. Same seed, same landscape. Output is roughly −1 to 1.

**fbm** (fractal Brownian motion) samples the noise a few times at doubling frequency and adds the results. The first octave is the big sweep. Later octaves add smaller bends. Flow fields use four octaves.

## The URL

`encodeSettings` writes `algo`, `seed`, `palette`, and that algorithm's controls into `URLSearchParams`. `decodeSettings` reads them back.

- An unknown algorithm falls back to Current.
- An unknown palette falls back to that algorithm's default palette.
- A number that is missing, or not a number, keeps the default.
- A number outside the slider range is clamped, then snapped to the slider step.
- A choice such as symmetry `3` snaps to the nearest real option (`2` or `4`).
- Seeds are trimmed to 32 characters and limited to letters, digits, `_`, and `-`, so the link stays a normal query string.

The round trip is tested for every algorithm, and one test locks the exact query string of the default Current piece. If a slider's name or default changes, that test fails on purpose.

## Painting and export

Stroke widths are "reference pixels on a 1000px canvas". At export size S the width is `reference * S / 1000`. A line that is 1.6px on screen is 4.8px in a 3000px PNG. Proportions stay put.

The on-screen canvas is sized to the frame times `devicePixelRatio`, capped at 2, so it stays sharp without a 4× bitmap on a phone.

Export builds a second canvas at 2000, 3000, or 4096 pixels, paints in batches of 300 marks, and yields with `setTimeout(0)` between batches so the tab can still paint "Exporting…". Then `toBlob` produces a PNG and a temporary `<a download>` clicks it. The file name is `atelier-<algorithm>-<seed>.png`.

4096×4096 is about 16 million pixels, which is a common browser limit. If a device refuses it, the status line says to try a smaller size. 3000 is the default and is the one I would demo.

## Current — the flow field

This is the one that looks like wind.

1. Simplex noise, summed with fbm, gives an angle at every point. A small constant is added so there is a prevailing direction rather than a scribble.
2. Paths start on a jittered grid inside the page (or inside one half, or one quadrant, if symmetry is on). The starts are shuffled so the draw order is not row by row.
3. Each path steps forward by a short distance. The angle eases toward the field instead of snapping to it, which is why the curves are smooth.
4. An **occupancy grid** remembers cells that already have ink. Walking into a used cell stops the path. Walking out of the canvas stops it too. Staying in the cell you are already in is allowed, otherwise a short step would collide with itself.
5. Paths shorter than 16 steps are dropped, so you do not get speckles in the gaps.
6. Colour comes from a blurrier noise sample at the start of the path. Neighbours tend to share a colour. Width and opacity get a small seeded wobble.
7. Symmetry 2× mirrors in x. Symmetry 4× mirrors in x and y. The mirrors are checked against the occupancy grid as well, so a path does not cross its own reflection.

The grid cell is a few stroke-widths across. Closer than that, lines would pile up. Farther, the page would look empty. That spacing is the main knob between "hairball" and "print".

## Composition — subdivided rectangles

This is the Mondrian-like one.

1. Start with one rectangle, inset by half the gap so the outer border matches the inner gaps.
2. While there are fewer cells than asked for, take the rectangles that are still big enough to cut. Pick one at random, weighted by area, so large regions get broken up before tiny ones do.
3. Cut the long side most of the time. The cut sits near the middle. The irregular slider widens how far it may wander. Both children stay a reasonable size (the ratio is clamped).
4. Stop when every remaining rectangle is too small, or the target count is hit. The loop is capped, so it cannot spin.
5. Paint the background in the palette's ink. Each cell is drawn slightly inset, and the ink showing through is the line. There is no separate "draw a border" step.
6. Most cells stay the paper colour. Some become an accent. If a neighbour already has that accent, it is rolled once more, which avoids two reds glued together.

A separate test checks that the cells cover the inner frame exactly and do not overlap. The area of the children equals the area of the parent, so the sum of the areas equals the frame.

## Assemblage — circle packing

This places circles that do not touch.

1. Pick the requested number of radii. Squaring the random value biases them toward the small end, which reads better than a uniform mix.
2. Sort the radii largest first. Big circles claim the space, and small ones fall into the gaps. The other order leaves holes a big circle can never fit.
3. For each radius, try up to 48 random centres inside the margin. Keep the first one whose distance to every placed circle is at least `r1 + r2 + gap`.
4. If all 48 fail, skip that radius and move on. The loop always ends. You may get fewer circles than you asked for when the page is full. The caption shows how many landed.

Checked against every pair, that is on the order of `attempts × n²` distance tests. A few hundred circles is comfortable. If I pushed this to thousands I would put the circles in a grid (a spatial hash) and only test neighbours. I would say that in an interview before anyone asks.

Solid style fills the circle and strokes a thin halo in the background colour so edges stay crisp. Grooved adds two inner rings. Outline draws the ring only.

The packing test checks two things: no two circles closer than `r1 + r2 + gap`, and every circle inside the margin.

## Mosaic — Truchet tiles

A Truchet tile here is a square with two quarter-circles in opposite corners. There are only two distinct tiles. Rotating one by 90 degrees gives the other.

The radius is **half** the cell, not the full cell. That is what makes the arc end on the midpoint of each edge. The next tile's arc ends on the same point, and the tangents match, so the strokes join into loops and, where four tiles agree, into circles.

A unit test checks that, for both tile types, the four arc endpoints are the four edge midpoints.

- **Scattered** flips a coin per cell.
- **Clustered** reads simplex noise. Neighbours usually pick the same tile, so you get long runs and big loops instead of static.

Every tile gets an ink band. Some tiles also get a thinner accent stripe, either by a coin flip or by a second noise sample. The band width is capped so it cannot be wider than the cell. Round caps on the stroke overlap the join by a hair, which hides the seam between tiles.

## What the tests actually lock

| Test | What would break it |
| --- | --- |
| FNV-1a vectors for `""`, `"a"`, `"foobar"` | A "small tweak" to the hash |
| First three mulberry32 outputs for seed 1 | A change to the mixer |
| A simplex sample for seed 1 | A change to the permutation or the blend |
| Same settings, two calls, deep-equal artwork | Any use of an unseeded source, or a shared stream that got reordered |
| Different seeds, different fingerprint | A generator that ignores the seed |
| Fingerprint of one Current picture | An accidental change to the flow field |
| Subdivision area and overlap | A bad split |
| Circle distances and margins | An off-by-one in the packing |
| Truchet endpoints | A wrong radius or angle |
| URL round trip, clamps, bad input | A broken share link |
| No `Math.random` anywhere under `src/` | Someone reaching for the easy API |

The fingerprint hashes rounded coordinates, so it is a stable id for a picture. I can say: "I do not snapshot pixels. I snapshot the geometry the pixels come from."

Same seed and same settings match exactly inside one JavaScript process. The math is IEEE-754 and the hash is integer arithmetic, so another machine running the same code reproduces it too. I would not claim that a different language's sine function will match bit for bit. The link is a JavaScript link.

## Likely interview questions

**Why not `Math.random`?**
I need the same sequence twice: once when I draw, and again when someone opens the link or when a test runs. `Math.random` does not take a seed. mulberry32 does. It is not cryptographic, and I say that. It is fast and repeatable, which is the job.

**How does a link bring the picture back?**
The query string is the settings: algorithm, seed, palette, sliders. On load I parse it, clamp anything silly, and call the same pure function the slider calls. There is no database and no id. The picture is a function of those numbers.

**What happens, step by step, when I move a slider?**
The input updates one field. On the next frame I write the URL, generate the mark list, and paint it. I do not restart the intro animation for a slider, because that would flash. I do animate when the algorithm or the seed changes.

**Why split generate from paint?**
So I can test the picture without a canvas, and so export can paint the same marks at another resolution. If generation called `fillRect` directly, the tests would need a DOM, and a 4096px export would be a second implementation.

**How does the flow field avoid a scribble?**
Two things. The angle eases toward the noise instead of jumping, and an occupancy grid stops a path when it would draw on top of one that is already there. Short leftovers are thrown away. The grid resolution is tied to the stroke weight, so the gap stays a few strokes wide when you export bigger.

**What is the cost of the circle packing?**
For each circle I try a fixed number of positions, and each try looks at the circles already placed. That is O(attempts × n²). n is a couple of hundred, so it is fine. The honest next step is a spatial hash. I also place large circles first, which is what makes the packing look full instead of like a few big circles that would not fit.

**How do you keep a 4096px export from freezing the tab?**
The slow part would be painting tens of thousands of marks in one turn. I paint a few hundred, then `setTimeout(0)` so the browser can breathe, then continue. `toBlob` is already async. The geometry was computed up front, at a resolution-independent size, so export does not rerun the algorithm.

**How do you know a shared link cannot crash the generator?**
`decodeSettings` never throws. Bad algorithm, bad palette, missing numbers, `NaN`, and out-of-range numbers all become defaults or clamped slider values. There is a test for each of those.

**What would you do next?**
A spatial hash for packing if the counts got large. A worker for the 4096px paint if a low-end phone struggled, though the mark list would have to be copied across. And a fifth algorithm only if it looked different from these four. I would not add a backend. The point of the project is that the picture is a pure function.

**How is this different from your bus tracker and the scorebook?**
Those are about state that changes because the world changes: where the bus is, what the score is. This one is about state that is a seed. The engineering I want to talk about is the pure generator, the seeded streams, and the URL as the save file. The drawing is the part you can see in thirty seconds.
