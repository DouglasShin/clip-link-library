<p align="center"><img src="icons/icon128.png" width="96" alt="Clip"></p>

<h1 align="center">Clip — Link Library</h1>

<p align="center">
  Save web pages and YouTube videos, find them again in seconds, and keep them organized.<br>
  No ads, no tracking, no account — your library stays in your browser.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/acelojhpglmjjlpiepbmoenjdjnebemj"><b>Chrome Web Store</b></a> · <b>English</b> · <a href="README.ko.md">한국어</a> · <a href="PRIVACY.md">Privacy Policy</a> · <a href="https://ko-fi.com/douglasshin">Support on Ko-fi</a>
</p>

---

<p align="center"><a href="https://douglasshin.github.io/clip/"><img src="docs/video/intro-en.png" width="760" alt="Watch the 36-second intro video"></a><br><a href="https://douglasshin.github.io/clip/">▶ Watch the 36-second intro</a></p>

<p align="center"><img src="docs/screenshots/en/2_dashboard.png" width="760" alt="Dashboard"></p>

## Features

- **Dashboard in one click** — Click the Clip icon to open a small dashboard. Opening it doesn't save anything. Choose **Save this page**, search your links, or jump to your 5 most recent saves.
- **Instant shortcuts** — `Alt+C` saves the current page right away. `Alt+Z` undoes it within 60 seconds. In the library, press `/` to search.
- **Titles and thumbnails fill in automatically**, and titles you edit yourself are never overwritten.
- **Organize your way** — tags, folders, notes, favorites, card or list view, filters by date, tag and type.
- **Overview page** — up to 6 pinned top sites, recent websites and videos, and unread links resurfaced.
- **Welcome tour** — a 4-step guide on first install. Replay it anytime from Settings (the gear at the top of the library).
- **Light / dark / system theme**, UI in English, Korean, Japanese, and Chinese (Simplified and Traditional), following your browser language.
- **Backups** — export and import everything as a JSON file. Clip keeps up to 3 restore points before each import.

<table>
  <tr>
    <td><img src="docs/screenshots/en/0_home.png" alt="Overview"></td>
    <td><img src="docs/screenshots/en/1_library.png" alt="Library"></td>
  </tr>
</table>

## Install

Install Clip from the **[Chrome Web Store](https://chromewebstore.google.com/detail/acelojhpglmjjlpiepbmoenjdjnebemj)**. Store installs update automatically.

To install it manually instead:

1. Download this repository (**Code → Download ZIP**) and unzip it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the folder that contains `manifest.json`.

Manual installs don't update automatically. To update, replace the folder with the new version and click reload (↻) on the extension card.
Uninstalling may delete your saved links, so **export a backup from Settings first**.

## Privacy

Everything is stored only in this browser (`chrome.storage.local`). There is no Clip server, no account, no analytics and no ads.
Clip connects to other sites only to fetch the title and thumbnail of links you save. See the full [Privacy Policy](PRIVACY.md).

## Support

Clip is free. If it saves you time, you can support development on **[Ko-fi](https://ko-fi.com/douglasshin)** ☕
The support link inside Clip opens Ko-fi in a new tab only when you click it — every feature works the same either way.

## Credits & license

- Fonts: Hahmlet, IBM Plex Sans KR, IBM Plex Mono — SIL Open Font License (`fonts/OFL.txt`)
- Icons: Lucide — `LUCIDE-LICENSE.txt`
- Clip's own code: all rights reserved. You're free to read it and use it personally.
