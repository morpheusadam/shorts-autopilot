// Shared default settings (popup + background). content.js keeps its own copy (content scripts can't import).
const DEFAULTS = {
  enabled: true,      // master switch
  loops: 1,           // play each short this many times before moving on
  delay: 0.6,         // seconds to wait (with a countdown ring) before going to the next short
  maxSec: 0,          // move on after this many seconds even if the short is longer (0 = off)
  skipAds: true,      // skip sponsored shorts
  pill: true,         // show the small on-page control
  reels: true,        // Reels look: biggest player, slim side rail (desktop) / bottom bar (narrow window)
  breakEvery: 0       // gentle break reminder after this many shorts (0 = off)
};
