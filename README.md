<p align="center"><img src="docs/hero.webp" width="100%" alt="Shorts Autopilot: a Reels-style YouTube Shorts player with a side rail and a library panel"></p>

<p align="center">
<a href="manifest.json"><img src="https://img.shields.io/github/manifest-json/v/morpheusadam/shorts-autopilot?style=for-the-badge&label=version&color=ff2d6f" alt="Version"></a>
<img src="https://img.shields.io/badge/Manifest-V3-ff5a3c?style=for-the-badge" alt="Manifest V3">
<img src="https://img.shields.io/badge/permissions-storage%20only-ff8a1f?style=for-the-badge" alt="Only the storage permission">
<a href="LICENSE"><img src="https://img.shields.io/github/license/morpheusadam/shorts-autopilot?style=for-the-badge&color=7a1cff" alt="MIT license"></a>
</p>

<p align="center">
<a href="#install">Install</a> · <a href="#features">Features</a> · <a href="#library">Library</a> · <a href="#privacy">Privacy</a> · <a href="#فارسی">فارسی</a>
</p>

Shorts Autopilot is a Chrome extension for YouTube Shorts. When a short ends, the next one plays. It can also swap YouTube's layout for a bigger player with a clean side rail.

<img src="docs/desktop-dark.webp" alt="The Shorts page in dark theme with a full-height player and the side rail">

## Features

| | |
|---|---|
| ⚡ **Auto-next** | Moves on when a short ends. Watch each one 1, 2 or 3 times first. |
| ⏱️ **Countdown ring** | A small pill fills up before the jump. Press `Esc` to stay. |
| ⏭️ **Skips** | Passes sponsored shorts, and shorts longer than a limit you set. |
| 📱 **Reels look** | Full-height player with a side rail. Narrow windows get a bottom tab bar. |
| 🔖 **Library** | Your liked, saved and recently watched items, next to the player. |
| 📺 **Long videos** | One click returns to the last long video you had open in the tab. |
| ☕ **Break reminder** | Pauses every N shorts. The popup also counts today's shorts. |
| 🌗 **Light and dark** | Follows YouTube's theme. English and Persian, with right-to-left layout. |

## Library

<img src="docs/library-light.webp" alt="The library panel open beside the player, showing a grid of liked shorts">

Open **Library** in the rail to browse without leaving the short you are on.

- **Liked:** up to 300 of your most recent likes.
- **Saved:** your Saved Shorts and Watch later lists.
- **History:** the last 40 shorts and 20 videos.

Each tab separates shorts from long videos.

It loads nothing until you open it. Lists are then kept on your computer and reused for 5 minutes, and closing the panel removes its covers from the page.

## On narrow windows

<img src="docs/screens.webp" alt="The narrow layout, the library in Persian, and the settings popup">

## Install

1. [Download the ZIP](https://github.com/morpheusadam/shorts-autopilot/archive/refs/heads/main.zip) and unzip it, or `git clone` this repo.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder.
4. Open any YouTube Short. The toolbar icon opens the settings.

It is built for Chromium browsers such as Chrome, Edge and Brave.

**Updating:** replace the files, then press the reload icon on the extension's card.

## Shortcuts

| Keys | Action |
|---|---|
| `Alt+Shift+A` | Turn Autopilot on or off from any tab. Change it in `chrome://extensions/shortcuts`. |
| `Alt+A` | Turn it on or off on the Shorts page. |
| `Esc` | Stay on the current short, or close the library. |

## Privacy

- There is no analytics, no tracking and no server of ours.
- The only permission is `storage`.
- When you open the library, the extension reads your own Liked, Saved Shorts, Watch later and History pages from YouTube, using the session you are already signed in to. Covers come from YouTube's image server, which it also asks whether an item is a short.
- Those lists stay in `chrome.storage.local` on your computer. Removing the extension deletes them.
- Settings are in `chrome.storage.sync`, so Chrome may sync them between your own devices.

## How it works

A short loops, so the player never reports that it ended. Autopilot watches the playback time, notices when it wraps back to the start, and clicks YouTube's own "next" button. If the button is missing, it sends the `ArrowDown` key.

| File | Role |
|---|---|
| `content.js` | Playback, auto-next and the countdown pill |
| `reels.js` | Reels look, side rail and tab bar |
| `library.js` | Library panel and its local cache |
| `popup.*` | Settings |

The interface lives in closed shadow roots, so its styles and YouTube's do not mix. There is no build step and there are no dependencies.

## فارسی

<div dir="rtl">

افزونهٔ **Shorts Autopilot** برای تماشای شورتز یوتیوب در کروم است. هر شورت که تمام شود، بعدی خودش پخش می‌شود.

- **ظاهر ریلز:** پخش‌کنندهٔ تمام‌قد با منوی کناری؛ در پنجرهٔ باریک، منو پایین صفحه می‌آید.
- **کتابخانه:** پسندیده‌ها، ذخیره‌شده‌ها و تاریخچهٔ کوتاه، کنار همان شورتی که می‌بینید.
- **ویدیوهای بلند:** با یک کلیک به آخرین ویدیوی بلندی که در همان تب باز بود برمی‌گردید.
- **تنظیمات:** تعداد تکرار، مکث قبل از رفتن، رد کردن تبلیغ و یادآور استراحت.

**نصب:** فایل ZIP را بگیرید و باز کنید. در `chrome://extensions` گزینهٔ Developer mode را روشن کنید، Load unpacked را بزنید و پوشه را انتخاب کنید.

**حریم خصوصی:** کتابخانه فقط وقتی بازش کنید، فهرست‌های خودتان را از یوتیوب می‌خواند و روی کامپیوتر خودتان نگه می‌دارد. افزونه آمارگیری و سرور جداگانه ندارد.

</div>

## Credits

Screenshots show public videos from NASA's YouTube channels, used as sample content. This project is not affiliated with or endorsed by NASA, YouTube, Google or Instagram.

[MIT](LICENSE)

<!-- jala:footer:start -->
---

### Connect & support

- Website: [bineret.com](https://bineret.com)
- Telegram: [@Bineretweb](https://t.me/Bineretweb)
- GitHub: [@morpheusadam](https://github.com/morpheusadam)
- Donate (crypto: USDT, BTC, ETH): https://github.com/morpheusadam/.github/blob/main/DONATE.md

If this project is useful to you, a star helps other people find it.
<!-- jala:footer:end -->
