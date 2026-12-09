# Game improvement plan: Aurora's World

Built from `GAME-AUDIT.md` (308 terms). Each item here closes a PARTIAL or MISSING term. When an item ships, its row in
the audit changes in the same PR, and `npm run check` keeps the ledger honest.

## Status

- **Done in this branch:** Phase 0, then G1, G2, G3, G5, G6, G7, G9, W1, W2 (decals), W5, L2, L3, L4 (contact shadows), L5, C1, C2 (winter and spring), C4 (local) and C5 (lookdev).
- **Partly done:** G3 (reduced motion is everywhere now; the one-finger hug and volume slider are still open)
  and W2 (draw calls are now measured on the HUD but not reduced yet).
- `GAME-AUDIT.md` is always the current truth.

## Summary

1. The core is strong. Squish feel, juice, the collection loop, onboarding and the safe-area UI were already HAVE.
   This branch added hitstop, trauma shake, apex hang, input buffering and touch magnetism.
2. Three real save bugs are fixed and tested: stale copies brought back spent items, a reopened move link gave twice,
   and play during a move-in overwrote it. Fuzzing, property tests and a golden snapshot now guard saves.
3. 101 terms are N/A: single player, no server, WebGL2 on phones, a stylised toy look. Each one has a reason in the
   audit, so nothing was dropped silently.
4. The biggest gaps left are content and look, not plumbing:
   - off-season the places have nothing to discover
   - no music
   - no photo mode
   - no localization
   - no shader prewarm, LOD or batching
   - no visual regression gate
5. The plan below orders them by value per cost. Performance headroom comes before anything that adds density.

## Rules every item follows

- Phone first: hold 60 fps on a mid iPhone. Check with `?flags=frameHud` on a device and `scripts/bench.mjs` against
  `bench/baseline.json`; the p99 gate fails at +25%.
- Every runtime feature gets a kill switch in `src/flags.ts`. `scripts/smoke.mjs` plays with all of them on and all
  off.
- Kids audience (Apple Kids category):
  - no third-party analytics
  - nothing personal leaves the device
  - no fail states
  - reduced motion is respected everywhere
- Pure logic goes in its own tested module, as `juice.ts` and `voices.ts` do; `main.ts` only wires it in.
- Look changes ship with before/after captures made with the same switch (`?poster&flags=name:off`).

## Left out on purpose

| terms | why |
|---|---|
| Networked multiplayer (prediction, rollback, tick rate, lag compensation…) | Owner decision: single player, no server. |
| Path/ray tracing, BVH, ReSTIR, DDGI, surfels, voxel GI, SSGI, SSR, HZB, VRS, mesh shaders, meshlets, async compute, indirect/GPU-driven | WebGL2 in WKWebView has no compute or hardware RT. Each row names the phone substitute. |
| Platformer movement (fast fall, corner correction, ledges, slopes, step-up), root motion, motion matching, IK | There is no avatar to steer. The squishy's soft-body springs cover it. |
| Film looks (lens flare, chromatic aberration, grain, distortion, halation, motion blur, TAA family) | A clean toy look, motion comfort for kids, and MSAA is enough. |
| Mastery curve, risk vs reward, rubber-banding | A cozy toy with nothing to win or lose, by design. |
| Shadow maps + PCF/PCSS | Blob shadows already ground everything. Revisit only after LOD/batching frees budget (item L4). |
| Area lights, multi-bounce GI, radiance cache | Reframed as one baked SH probe per place (L1), which covers all three for a stylised look. |

## Phase 0: fix and measure (done in this branch)

| id | terms | work | switch | check | size |
|---|---|---|---|---|---|
| P0.1 | Kill switches, Regression gates, Vacuously true | flags.ts; checklist gate; CI also builds | `?flags=` | checklist.test.ts, CI | S |
| P0.2 | Percentile frame times, Frame pacing, Profiling | frameStats.ts; frameHud; bench.mjs + baseline | frameHud | flags.test.ts, bench | S |
| P0.3 | Race conditions, Eventual consistency, Idempotency, Liveness | stuck press/hug; move-in race; born/rev/movedIn merge; boot timeout | none (bug fixes) | move.test.ts, fuzz.test.ts | M |
| P0.4 | Fuzzing, Property-based, Golden | fuzz.test.ts | none | itself; shown to fail without the fix | S |
| P0.5 | Graceful degradation, Crash reporting, Allocation-free, CPU vs GPU | context-loss reload; errors.ts; puff leak; Low Power DPR fix | none | flags.test.ts, smoke | S |

## Lanes

Two lanes touch different files and can run in parallel:

- **Game:** `main.ts`, `squishy.ts`, `ui.ts`, `audio.ts`, `save.ts`.
- **World:** `placeScenes.ts`, `scene.ts`, `island.ts`, `autumn.ts`, `halloween.ts`, `bath.ts`.

## Phase 1: feel and play (game lane)

| id | terms | work | switch | check | size |
|---|---|---|---|---|---|
| G1 | Feedback layering, Haptics | Haptic on stroke (selection ticks), tickle, hug, friend/visitor/baby taps; a ramp while pressing | feedbackLayers | unit test of the haptic map; device feel | S |
| G2 | Impact frame | One soft ring/flash frame on hard landings | impactFrame | frame-step capture | S |
| G3 | Accessibility | Reduced motion for CSS animations; one-finger hug (long press + wiggle); volume slider | calm | smoke `calm` run, axe-style label check | M |
| G4 | Recognition over recall, Contextual prompts, Onboarding | "Ways to play" picture card; icon + sound with every text prompt for pre-readers | none (UI) | ui-demo options first | M |
| G5 | Photo mode | Kid-safe snap: hides UI, saves to Photos/downloads, no sharing | photo | smoke clicks it; file exists | M |
| G6 | Adaptive / dynamic music | Procedural music-box loop per season and for the bath, own toggle, ducked under chimes | music | voices budget test; listen test | M |
| G7 | Spatial audio | Stereo pan by screen x for friends and visitors (StereoPanner) | spatial | unit test pan(x) | S |
| G8 | Localization | String table, Spanish first; layouts tolerate +30% text | lang | test: every key in every language | L |
| G9 | Livelock | Event-driven hat/grow-up card queue instead of 400 ms polling | none | test with fake timers | S |

## Phase 2: performance headroom (world lane, before density)

| id | terms | work | switch | check | size |
|---|---|---|---|---|---|
| W1 | Shader precompilation, Hitches, Prefetching, Loading masking | `renderer.compileAsync` for each place behind the title; idle-prebuild the next place; puff wipe on travel | prewarm | bench hitch count, first-visit p99 | M |
| W2 | Draw calls, HLOD, State changes | Log renderer.info in frameHud; merge static props per material per place | batching | calls per place before/after | M |
| W3 | LOD, Impostors, Texel density | Lighter grid/material and half-size face for background friends | lod | bench p99 with 4 friends out | M |
| W4 | Thermal throttling | 20-minute device soak with frameHud logging | none | soak log in docs | S |
| W5 | Allocation-free frames | Pool fx sprites and puffs | pools | heap snapshot flat over 60 s | S |

## Phase 3: look (world lane)

| id | terms | work | switch | check | size |
|---|---|---|---|---|---|
| L1 | Light probes, IBL, GI | PMREM/SH probe from each place's own sky; island environment map | probes | before/after captures | M |
| L2 | SSS, Foliage translucency | Wrap diffuse + tinted back light on squishies and canopies (onBeforeCompile) | sss | captures + bench | M |
| L3 | Wetness | Lower roughness and more clearcoat for 20 s after a bath | wet | capture | S |
| L4 | Ambient occlusion, Specular occlusion, Terrain blending, Contact shadows | Baked vertex AO on props; darker blob core; AO rings at ground contact | ao | captures | M |
| L5 | Specular aliasing, Temporal stability | fwidth fade on glitter flecks | none | zoomed-out capture, no shimmer | S |
| L6 | Height fog, Aerial perspective, God rays | Height term in the fog chunk; additive shaft cards | fog2 | captures + bench | S |
| L7 | Caustics, Refraction, Planar reflections | Scrolling caustics and UV wobble on bath water; faint flipped duck | bathfx | captures | S |
| L8 | Anti-tiling, Normal/Detail maps | Two-offset sea blend; tiny normal map for bamboo/knit/felt | detail | captures | S |
| L9 | Depth of field | Pre-blurred backdrop texture (no post pass) | dof | captures + bench | S |
| L10 | Grass blades, Wind | Instanced tufts at the island rim; two-frequency wind with gusts | nature | bench + capture | S |

## Phase 4: content and production

| id | terms | work | check | size |
|---|---|---|---|---|
| C1 | Discoverability, Environmental storytelling, POI density | Pokeable props in every plain place (Dec-Sep is currently silent) | smoke pokes each place | M |
| C2 | Replayability, Snow, Rain, Daily rhythm | Winter and spring dress, a gentle rain day, evening light at bedtime | season tests | L |
| C3 | Weenies, Minimap, Wayfinding | Island places become tappable travel; persistent place badge | ui-demo first | M |
| C4 | Visual regression testing | Playwright poster capture with a tolerance in CI (fixed seed, fx masked) | CI | M |
| C5 | Look development, Reference matching, Blind review | `?lookdev` turntable per finish; real squishy-toy photos beside renders; shuffled A/B picks | review notes | S |
| C6 | Playtesting | A dated note per kid session: where they stalled, what they repeated | docs/playtests | S |

## Order and timing (estimate, medium confidence)

Phase 0 is done. Each of these phases is about one focused day of agent work with its checks:

- G1, G2, G9, W1, W2
- G3, G5, G7, W3, L3, L5
- G6, L1, L2, L4, C1
- G4, G8, C2, C3, C4

Device checks (W4, haptic feel, frameHud numbers) need a real iPhone and are the slowest real constraint.

## Decisions for the owner

1. **Early-friend unlock.** Move codes are unsigned and carry each squishy's `got` time. Once `SELLING_FROM` is set, a
   crafted code could pass `isEarly` (unlock.ts:51-54). Should imported squishies count as early?
2. **Telemetry.** Today only start time is sent. May aggregate counts (sessions, boxes opened, error count) go
   through the same channel, after a Kids-category review?
3. **Languages.** Which languages, and does the owner want localized hint audio for pre-readers?
4. **Music.** Is procedural music-box music on by default, or opt-in?
5. **Photo mode.** Save-only, or also a share sheet behind a parent gate?
6. **Shadow maps.** After W2/W3, is a single hero shadow map worth its cost on older iPhones, or stay with blobs?
7. **Island map.** The title island names eight landmarks (Steamer Bay, Spooky Hollow, Candy Cove…), but the game has five places (tea table, beach, boat, living room, city). Which landmark should take you to which place, or should the island be redrawn around the five places?
