<div align="center">

# The Shards of Aethelon

**An interactive site for a fictional fantasy book universe: five worlds, five book cycles, one broken Source.**

[Open the live demo](https://aethelon.dzlabs.workers.dev/)

[![Astro](https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white)](https://astro.build)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![GSAP](https://img.shields.io/badge/GSAP-3-0AE448?logo=greensock&logoColor=black)](https://gsap.com)
[![Lenis](https://img.shields.io/badge/Lenis-smooth%20scroll-111111)](https://lenis.darkroom.engineering)
[![WebGL](https://img.shields.io/badge/WebGL-shader-990000?logo=webgl&logoColor=white)](#how-it-is-built)
[![i18n](https://img.shields.io/badge/i18n-EN%20%C2%B7%20UK%20%C2%B7%20RU-d7b26c)](#internationalisation)

<img src=".github/assets/home.jpg" alt="Home page: the sphere of Aethelon under the title" width="100%" />

</div>

## About

*The Shards of Aethelon* is a concept project: a promotional site for a book universe that does not exist. Fifteen centuries ago a single world broke into five shards. Each shard kept one Will of the Source, and each one became a world with its own magic, society, and a cycle of three novels.

The goal was a site that feels like the universe itself rather than a page about it. Every world has its own visual language, interactive map and mini-game, and the shared parts (the timeline, the web of characters, the quiz) tie the five together. There is no narrator and no marketing copy: the worlds are shown through everyday detail.

The books are fictional, and so are the store buttons: they open a note that the project is a concept.

## Highlights

| | |
|---|---|
| <img src=".github/assets/ossmark.jpg" alt="Ossmark page" /> | <img src=".github/assets/ylmara.jpg" alt="Ylmara page" /> |
| **Ossmark** — soot, brass and od. A morning gazette explains how the city lives, a rotatable 3D cut-away of Vellmouth, and the Workbench: drag parts onto a blueprint, set pressure and rhythm, and the device assembles itself. | **Ylmara** — a living forest. A scroll unrolls on vine rollers as you read, an island map switches between day and night, and *Tune to the forest* asks you to match a resonance wave. |
| <img src=".github/assets/twain.jpg" alt="Twain page" /> | <img src=".github/assets/revenne.jpg" alt="Revenne page" /> |
| **Twain** — dusk and candlelight. A cathedral window tells the kingdom's story, a full-width map of Calvere zooms into regions with heraldic banners, and *The Rite of Meeting* leads through four choices to one of twelve spirit Totems. | **Revenne** — an empire that dreams. Scenes float on clouds as the camera descends from night to dawn, a lens reveals the dream behind the waking city, and *The Dream Book* reads three fragments of a dream. |
| <img src=".github/assets/altessa.jpg" alt="Altessa page" /> | <img src=".github/assets/books.jpg" alt="Books page" /> |
| **Altessa** — sky islands and wind. Painted sails on a mast, an island you hold together with runes, an archipelago map, and *Make a stave*: combine runes on a crystal to cast one of 18 named staves (and a few secret ones). | **Books** — a bookcase with one cycle per shelf. A chosen book turns to show its cover while the cycle's story opens beside it; on phones the shelves become a swipeable carousel. |

Also on the home page: a hero sphere rendered with a WebGL shader that breaks into five world crystals, a pinned explainer of the Source and the Hearts, a map of the 60 Scars between worlds, a horizontal timeline of fifteen centuries, a web of seventeen characters with full character cards, and a twelve-question quiz that matches you to the hero closest to you.

## How it is built

- **Astro, fully static.** Every page is pre-rendered; there is no server and no client framework. Each interactive block is an Astro component with its own scoped styles and a small TypeScript module that boots it.
- **Animation.** GSAP and ScrollTrigger drive scroll-linked scenes; Lenis provides smooth scrolling. Most living backgrounds, maps and mini-games are hand-written Canvas 2D or SVG. The hero sphere is a single fragment shader in WebGL.
- **Performance.** Animation loops pause when their block leaves the screen or the tab is hidden, canvases cap the device pixel ratio, and each world page loads only its own background script. All artwork goes through `astro:assets` and is served as responsive AVIF/WebP.
- **Accessibility.** Dialogs use native `<dialog>` with focus management and Escape; mini-games and maps are keyboard-operable; `prefers-reduced-motion` replaces motion with static states without hiding content.
- **Design system.** Colour, spacing and type tokens live in `src/styles/tokens.css`. Gold is the only interface metal; world colours appear only as tints. Headings use Cormorant Garamond, everything else Jost (self-hosted via Fontsource).

### Internationalisation

The site is available in English, Ukrainian and Russian (`/en/`, `/uk/`, `/ru/`). Dictionaries live in `src/i18n/*.{en,uk,ru}.ts`; the Ukrainian and Russian ones are typed against the English dictionary, so a missing or extra key fails the build. Names of people and places are transliterated consistently across languages; book titles stay in English.

## Tech stack

| Area | Tools |
|---|---|
| Framework | [Astro 7](https://astro.build) (static output), `astro:assets` |
| Language | TypeScript (strict), HTML, CSS |
| Motion | [GSAP 3](https://gsap.com) + ScrollTrigger, [Lenis](https://lenis.darkroom.engineering) |
| Graphics | Canvas 2D, SVG, WebGL (GLSL fragment shader) |
| Fonts | [Fontsource](https://fontsource.org): Cormorant Garamond, Jost |
| Tooling | `@astrojs/check`, Vite |

## Getting started

Requirements: **Node.js 22.23 or newer** (Node 24 LTS recommended) and npm.

```bash
git clone https://github.com/dmitriy-zhuravlev07/aethelon.git
cd aethelon
npm install
npm run dev        # http://localhost:4321 → redirects to /en/
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run check` | Type-check `.astro` and `.ts` files |

The output in `dist/` is plain static files and can be hosted anywhere (Netlify, Vercel, Cloudflare Pages, GitHub Pages). Before deploying, set `site` in `astro.config.mjs` to the real domain so share previews get absolute URLs.

## Project structure

```text
src/
├── assets/         artwork: worlds, heroes, covers, world-specific scenes
├── components/
│   ├── home/       hero, Source & Hearts, Scars map, timeline, character web
│   ├── books/      the bookcase
│   └── world/      shared world blocks + one folder per world
├── data/           worlds, heroes, books, Scars, quiz scoring
├── i18n/           dictionaries (en / uk / ru) and helpers
├── layouts/        Base layout: head, sky, header, footer, quiz
├── pages/          [lang]/ routes, root redirect, 404
├── scripts/        client-side modules: core, cursor, home blocks, world scenes
└── styles/         design tokens and global styles
public/             favicon and the share image
```

## Credits

All illustrations, texts, characters and code were made for this project. The books, worlds and characters are fictional. Store names and logos on the book buttons belong to their respective owners and are used only to illustrate the concept.

## License

© 2026. All rights reserved. The original code, artwork, and text are published for portfolio review. See [LICENSE](LICENSE) for the copyright notice.
