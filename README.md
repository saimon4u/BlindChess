# Blindfold — Blind Chess Trainer

A lightweight, private, offline-ready web app for training blindfold chess. Seven focused drills rebuild the board in your head: square sense, colour, diagonals, piece moves, piece tracking and position memory. No accounts, no backend, no build step — just static files you can host on GitHub Pages.

## Drills

| Drill | What it trains | How you answer |
| --- | --- | --- |
| **Square Color** | The colour rule (`file + rank` odd = light) | Two buttons: **Light** / **Dark** (keys `L` / `D`) |
| **Find the Square** | Coordinate → square | Tap the square (arrow keys + `Enter`, or tap) |
| **Name the Square** | Square → coordinate | Type chess notation (`e4` or `4e`), checks itself |
| **Diagonal Sense** | Bishop geometry | **Yes** / **No** — do two squares share a diagonal? (keys `Y` / `N`) |
| **Piece Moves** | Every destination of a piece, with notation | Pick any piece (or *I place it* on the board), tap every destination |
| **Track the Piece** | Blind calculation | Follow direction steps (“2 north, 1 east”) and type the final square |
| **Position Memory** | Holding a position | Study the board, then type where one piece stood once it is covered |

Every wrong answer explains itself (colour formula, rank/file gaps, the full route, every legal destination in notation).

## Features

- **Board hide / show** — the board turns plain white with one tap, so you can answer from memory.
- **Coordinate labels on / off** — separately toggle files and ranks, or hide them completely for real blindfold work.
- **Flip to Black’s view** — read the board from the other side.
- **Typing answers** — *Name the Square*, *Track the Piece* and *Position Memory* take typed coordinates in normal chess notation; valid answers submit instantly, focus is never lost between questions.
- **Custom time control** — presets (1 / 3 / 5 / 10 minutes), untimed, or any custom time from 10 seconds to 60 minutes. The clock pauses when you pause.
- **Pause any time** — with the button or `P`; timers, countdowns and auto-advance freeze. Hiding the board in a drill that needs it auto-pauses; Track the Piece simply covers the board.
- **Progress & stats** — accuracy, correct answers, time trained, streaks, session history, skill breakdown, a 14-day practice chart, day streak and a daily goal. Saved locally in your browser.
- **Backup** — export your stats as JSON and import them on another device or after clearing site data.
- **Themes & sound** — light and dark, subtle WebAudio feedback tones (mutable).
- **PWA / offline** — installable, with a service worker that caches the app shell; bundled fonts and piece images mean zero third-party requests.
- **Responsive** — designed for phones, tablets and desktop; full keyboard support and reduced-motion friendly.

## Quick start

There is no build step. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

A local server is recommended (rather than `file://`) so the service worker and install prompt work.

## Deploy to GitHub Pages

1. Create a new repository on GitHub and push this folder to its `main` branch:

   ```bash
   git init
   git add .
   git commit -m "Build Blindfold chess trainer"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

2. In the repository, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) publishes the site on every push to `main`. You can also run it manually from the **Actions** tab.
4. Your trainer is live at `https://<your-username>.github.io/<your-repo>/`.

All paths are relative, so the site works at a username root or under a repository sub-path. If you prefer not to use Actions, **Deploy from a branch → main → / (root)** also works; `.nojekyll` is included.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `L` / `D` | Light / Dark (Square Color) |
| `Y` / `N` | Yes / No (Diagonal Sense) |
| `Enter` | Check a typed answer · advance after feedback · “I’m ready” (Position Memory) |
| Arrow keys | Move the board cursor in Find the Square / Piece Moves |
| `P` | Pause / resume |
| `Esc` | Close a dialog |

## Project structure

```text
index.html                 app shell, SVG icon sprite, header/footer
css/styles.css             design system, dashboard, library, progress, guide
css/trainer.css            session layout and all drill UI
js/chess.js                square math, piece moves, question generators
js/store.js                localStorage persistence, stats and backups
js/app.js                  shell, routing, static views, settings, data tools
js/trainer.js              session engine, all seven drills, HUD, summary
manifest.webmanifest, sw.js  installable PWA + offline cache
assets/                    bundled fonts, piece SVGs, icons, favicon
.github/workflows/deploy.yml  GitHub Pages deployment
```

Routes use the hash so refreshes and deep links work on any static host: `#/`, `#/train`, `#/train/<drill>`, `#/progress`, `#/guide` (drills: `color`, `find`, `name`, `diagonals`, `moves`, `track`, `memory`).

## Your data

Everything is stored in this browser’s `localStorage` under the key `blindfold.v1`. Nothing leaves your device. Use **Progress → Export backup** before clearing site data or moving to another browser, and **Import backup** to restore.

## Credits & licenses

- **Chess pieces** — [Cburnett](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces) by Colin M. L. Burnett, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). See `assets/pieces/LICENSE.md`.
- **Fonts** — DM Sans (Colophon Foundry / Jonny Pinhorn) and Fraunces (Undercase Type), both under the SIL Open Font License 1.1, bundled locally in `assets/fonts/`.
- Everything else in this repository was written for this project.
