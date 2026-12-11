# Atelier

Atelier is a generative art studio that runs entirely in the browser. Pick an algorithm, move the controls, and it redraws. The same seed and the same settings always produce the same picture, and the address bar is a link to that exact piece.

![The Atelier studio, showing a flow-field print and its controls](docs/screenshots/studio.png)

Built by Milan Varghese, second-year Computer Science & Software Engineering at Maynooth University.

## A few prints

All four use the seed `maynooth`. Open the app and you get the first one.

![Current — lines following a noise field. Seed maynooth, palette Riso.](docs/screenshots/current.png)

![Composition — subdivided rectangles. Seed maynooth, palette Primary.](docs/screenshots/composition.png)

![Assemblage — packed circles. Seed maynooth, palette Tide.](docs/screenshots/assemblage.png)

![Mosaic — quarter-circle tiles. Seed maynooth, palette Porcelain.](docs/screenshots/mosaic.png)

## Features

- Four algorithms: a flow field, rectangular subdivision, circle packing, and Truchet tiles.
- Sliders, palettes, and toggles that redraw as you move them.
- A seed. Randomise picks a new one. Typing the old seed brings the old picture back.
- The full settings live in the URL, so a copied link recreates the piece.
- PNG export at 2000, 3000, or 4096 pixels, larger than the on-screen canvas.
- Responsive layout, a present mode (`Escape` leaves it), and a reduced-motion path that skips the draw-on animation.
- No server, no API keys, no accounts. Nothing is uploaded.

## Tech stack

TypeScript, Vite, and the Canvas 2D API. Vitest for tests. ESLint for linting. GitHub Actions for CI, and a second workflow for GitHub Pages.

## Run it locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the studio |
| `npm test` | Run the unit tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve that build locally |

## How a picture is made

Each algorithm is a pure function from settings to drawing commands. A seeded generator (mulberry32) replaces `Math.random`, so the function is repeatable. The canvas only paints the result. The same split makes the tests easy: they compare the commands, and they never need a browser.

`HOW_IT_WORKS.md` explains each algorithm, the seed, the URL, and the export, and ends with interview questions and answers.

## Tests and CI

CI runs on every pull request and on pushes to `main`:

1. `npm run lint`
2. `npm run typecheck`
3. `npm test`
4. `npm run build`

The tests cover the seeded generator, simplex noise, URL encode/decode (including clamps and bad values), identical output for the same seed, circle packing with no overlaps, subdivision that tiles the frame, and Truchet arcs that meet at the edge midpoints.

## Project layout

```
src/
  main.ts                 UI wiring
  algorithms/             the four generators
  engine/                 PRNG, noise, palettes, URL state
  render/                 paint and PNG export
tests/                    unit tests
.github/workflows/        CI and GitHub Pages
```

## Live demo

After this is merged, GitHub Pages can host it at:

`https://milanvarghese55.github.io/generative-art-studio/`

That only works once Pages is switched on. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The workflow `.github/workflows/pages.yml` deploys on every push to `main`. The site is built with relative asset paths, so it works in a project subpath.

The repository also needs to be public for Pages on a free GitHub account, and Actions must be allowed to run.

## Licence

[MIT](LICENSE).
