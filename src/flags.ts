// Kill switches. Every new feel, look or system feature is named here with its default, so any one of them can be
// turned off without a new build: add `?flags=hitstop:off,trail:on` to the address (or set the same text in
// localStorage under "squishy-flags"). Unknown names are ignored. Tests read the same table.

export const FLAG_DEFAULTS = {
  /** A tiny freeze (a few frames) when a squish pops back or a box bursts open. */
  hitstop: true,
  /** A little less gravity at the top of a hop or toss, a little more on the way down. */
  apexHang: true,
  /** One soft ring on the floor, for a moment, when a toss lands hard (the impact frame). */
  impactFrame: true,
  /** Camera shake driven by a decaying trauma value. */
  trauma: true,
  /** Remember a tap that lands a moment too early (during a fly-in or a pop) and play it once it can. */
  inputBuffer: true,
  /** A finger that lands just outside a squishy still grabs it. */
  touchMagnet: true,
  /** Stacked sound + sparkle + haptic on every squish, scaled by how hard it was. */
  feedbackLayers: true,
  /** Pitch and volume nudged on every sound so repeats never sound copied. */
  soundVariation: true,
  /** At most a handful of new sounds at once, so a flurry of taps never turns into a wall of noise. */
  voiceLimit: true,
  /** A soft room echo in the bath. */
  reverb: true,
  /** A quiet sound bed for each place: waves at the beach and on the boat, a soft room hum indoors. */
  ambience: true,
  /** Banding-free gradients (dithering), soft leaf edges and sharper floors at an angle. */
  softImage: true,
  /** A very soft darkening at the screen's corners, to draw the eye to the middle. */
  vignette: true,
  /** Build and compile every place's shaders in quiet moments, so a first visit never stutters. */
  prewarm: true,
  /** A squishy fresh from the bath looks wet and glossy for a little while, then dries. */
  wet: true,
  /** Reuse sparkle and heart sprites instead of making new ones (no garbage while playing). */
  pools: true,
  /** Friends and visitors are heard from the side of the screen they are on. */
  spatial: true,
  /** A camera button for a photo of your squishies, with the buttons left out. */
  photo: true,
  /** A quiet music-box tune that changes with the season and in the bath (music.ts). */
  music: true,
  /** Outside autumn and Halloween, a place's own props squash and say something when tapped. */
  plainPokes: true,
  /** Light dancing in the bath water (a drifting caustic pattern). */
  caustics: true,
  /** Small flat floor decorations drawn together, one draw call per look. */
  batching: true,
  /** A long, still one-finger press melts into a hug, so hugging needs only one finger. */
  oneFingerHug: true,
  /** A soft gummy glow at a squishy's edges, as if light soaked into it (fake subsurface scattering). */
  sss: true,
  /** A soft shadow under each prop standing on the floor, so nothing looks pasted on. */
  contactShadows: true,
  /** Winter and spring dress the places: snowmen, pines, presents and snow; blossoms, flowers and butterflies. */
  seasonLook: true,
  /** Frame time numbers on screen (for testing on a phone). */
  frameHud: false,
} as const;

export type FlagName = keyof typeof FLAG_DEFAULTS;

const KEY = "squishy-flags";

/** Reads "a:off,b:on,c" (a bare name means on). */
export function parseFlags(text: string | null | undefined): Partial<Record<FlagName, boolean>> {
  const out: Partial<Record<FlagName, boolean>> = {};
  if (!text) return out;
  for (const raw of text.split(",")) {
    const [name, val] = raw.trim().split(":");
    if (!name || !(name in FLAG_DEFAULTS)) continue;
    const v = (val ?? "on").toLowerCase();
    out[name as FlagName] = !(v === "off" || v === "0" || v === "false");
  }
  return out;
}

function readOverrides(): Partial<Record<FlagName, boolean>> {
  let stored: string | null = null;
  let query: string | null = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    // no storage (private mode): defaults only
  }
  try {
    query = new URLSearchParams(location.search).get("flags");
  } catch {
    // no location (tests)
  }
  return { ...parseFlags(stored), ...parseFlags(query) };
}

let current: Record<FlagName, boolean> | null = null;

export function flag(name: FlagName): boolean {
  if (!current) current = { ...FLAG_DEFAULTS, ...readOverrides() };
  return current[name];
}

/** Test hook: set flags directly (null goes back to defaults + overrides). */
export function setFlagsForTest(values: Partial<Record<FlagName, boolean>> | null): void {
  current = values ? { ...FLAG_DEFAULTS, ...values } : null;
}
