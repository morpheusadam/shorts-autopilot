<p align="center"><img src="icons/icon128.png" width="96" alt="Shorts Autopilot icon"></p>

<h1 align="center">Shorts Autopilot</h1>

<p align="center">Hands-free YouTube Shorts for Chrome. When a short ends, the next one plays.<br>
Optional Reels look: the biggest possible player and a clean side rail, or a bottom tab bar on narrow windows.</p>

## Features

- **Auto-next.** YouTube loops a short forever. Autopilot moves to the next one when it ends.
- **Loops before moving on.** Watch each short 1, 2 or 3 times first.
- **Countdown ring.** A small pill shows a ring that fills before the jump. Press `Esc` to stay on the current short.
- **Skip long shorts.** Optionally move on after N seconds.
- **Skip ads.** Sponsored shorts are passed over.
- **Break reminder.** Every N shorts, Autopilot pauses and suggests a break.
- **Today counter.** See how many shorts played today.
- **Reels look** (Shorts page only):
  - wide windows get a full-height player and a left rail (Home, Search, Shorts, Subscriptions, Autopilot switch, You);
  - narrow windows get an edge-to-edge player and a bottom tab bar.
- **Shortcuts.** `Alt+Shift+A` turns Autopilot on or off from anywhere (change it in `chrome://extensions/shortcuts`). `Alt+A` toggles it on the page.
- **Light and dark** follow YouTube's theme. Interface in English and Persian.

## Install

1. Download this repo (Code → Download ZIP) and unzip it, or `git clone` it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder.
4. Open any YouTube Short. Click the toolbar icon for settings.

Works in Chrome, Edge, Brave and other Chromium browsers (Manifest V3).

## Privacy

No data leaves your browser. There is no analytics, no tracking and no network request of its own. Settings live in `chrome.storage.sync` and the daily counter in `chrome.storage.local`. The only permission is `storage`.

## How it works

YouTube Shorts loop instead of firing `ended`, so Autopilot watches the video's time and spots the wrap-around. It then clicks YouTube's own "next" button, falling back to the `ArrowDown` key. YouTube enforces Trusted Types, so all UI is built with DOM calls (no `innerHTML`). The pill and rail live in closed shadow roots, so they never clash with YouTube's styles.

## فارسی

**Shorts Autopilot** شورتزهای یوتیوب را خودکار جلو می‌برد: هر شورت که تمام شد، بعدی پخش می‌شود (مثل اسکرول خودکار ریلز اینستاگرام).
تنظیمات: تعداد تکرار، مکث قبل از رفتن، رد کردن تبلیغ، یادآور استراحت، و «ظاهر ریلز» با بزرگ‌ترین پخش‌کننده.
نصب: `chrome://extensions` → Developer mode → Load unpacked → انتخاب پوشه.
هیچ داده‌ای از مرورگر شما بیرون نمی‌رود.

## License

MIT
