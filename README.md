# HolyWord

A beautiful, cross-platform desktop Bible verse app that delivers daily scripture directly to your screen — with OS notifications, keyword search, bookmarks, multiple translations, and streak tracking.

## Features

- **Daily Verse** — A unique verse each day, deterministically selected across six rotating themes: Hope, Peace, Strength, Love, Faith, Courage
- **Random Verses** — Instant verse display with 30-day history to avoid repeats
- **OS Notifications** — Scheduled daily verse notification at your preferred time (default 8:00 AM) — click to open the full verse
- **Keyword Search** — Full-text search across all 377 curated verses by keyword, book name, or scripture reference (`⌘⌥S`)
- **Bookmarks & Highlights** — Save favorite verses with four color-coded highlights (Gold, Blue, Green, Pink); manage from a dedicated bookmarks panel (`⌘⌥K`)
- **Multiple Translations** — Toggle between WEB (bundled), KJV (live-fetched, no key required), NIV, and ESV per verse
- **Streak Tracking** — Consecutive daily reading streak shown on every daily verse
- **Global Hotkeys:**
  - `Cmd/Ctrl + Alt + B` — Show a random verse
  - `Cmd/Ctrl + Alt + D` — Show today's daily verse (updates streak)
  - `Cmd/Ctrl + Alt + S` — Open verse search
  - `Cmd/Ctrl + Alt + K` — Open bookmarks
- **System Tray** — Always accessible from the menu bar; no Dock clutter
- **Auto-Launch** — Optional launch at system login
- **Cross-Platform** — macOS, Windows, and Linux

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Electron](https://www.electronjs.org/) 45.x |
| Languages | JavaScript (ES2022), HTML5, CSS3 |
| Build | [electron-builder](https://www.electron.build/) |
| Bible Data | 377 curated verses (WEB) bundled; KJV via [bible-api.com](https://bible-api.com) |
| Persistence | Electron `userData` JSON files + `localStorage` |
| Legacy | Python 3 + Tkinter (`app.py`) — superseded by Electron build |

## Installation

### Option 1 — Download (Recommended)

Download the latest release for your platform from [Releases](https://github.com/SGLTechDev/holyword/releases).

- **macOS**: Open the `.dmg` and drag HolyWord to Applications.
- **Windows**: Run the `.exe` installer.
- **Linux**: `chmod +x HolyWord.AppImage && ./HolyWord.AppImage`

### Option 2 — Run from Source

**Prerequisites:** [Node.js](https://nodejs.org/) 18+

```bash
git clone https://github.com/SGLTechDev/holyword.git
cd holyword
npm install
npm start
```

### Option 3 — Build from Source

```bash
npm run build:mac   # macOS DMG + ZIP
npm run build:win   # Windows NSIS installer + portable EXE
npm run build       # Both platforms
```

## Configuration

Copy `.env.example` to `.env` to enable NIV and ESV translations (both require free API keys from their respective providers):

```bash
cp .env.example .env
# Edit .env and add your API keys
```

WEB and KJV translations work out of the box with no API key.

## Usage

After launching, HolyWord lives in your system tray (small cross icon). Use the global hotkeys from any app or right-click the tray icon to access all features. The overlay dismisses on any keypress or click.

## Contributing

1. Fork this repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make your changes and test on your platform
4. Commit with a clear message: `git commit -m "feat: describe the change"`
5. Push: `git push origin feature/your-feature`
6. Open a Pull Request

For significant changes, open an issue first to discuss the approach. Keep PRs focused on one feature or fix.

## License

[MIT](LICENSE) © SGLTechDev
