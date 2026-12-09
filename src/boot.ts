// Starts the game. On TrueAIGaming's play page the page's copy of the save is put back first (see mirror.ts), so
// the save is already there when the game reads it. In the iPhone app the app's own copy is put back instead (see
// native.ts).

import { startMirror } from "./mirror";
import { inApp, startNative } from "./native";

/** Never let a stuck bridge or a silent play page keep the game from starting. */
const within = <T,>(p: Promise<T>, ms: number): Promise<T | void> => Promise.race([p, new Promise<void>((ok) => setTimeout(ok, ms))]);

within(inApp() ? startNative() : startMirror(), 2500)
  .catch(() => {
    // Without the page's copy the game still starts, with what this browser kept.
  })
  .then(() => {
    // ?lookdev: the material turntable (lookdev.ts) instead of the game.
    const look = new URLSearchParams(location.search).get("lookdev");
    if (look !== null) void import("./lookdev").then((m) => m.startLookdev(look || null));
    else void import("./main");
  });
