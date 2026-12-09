# Game audit: Aurora's World (Squishy Closet)

- Date: 2026-12-08. Base commit `cd423cd`, graded as of this branch.
- Read-only code reading against the 308-term professional vocabulary (`terms.json`). No visual claims: whether a
  thing looks or feels good is proven later with captures, playtests and numbers.
- Statuses: `HAVE`, `HAVE (off)` (exists behind a switch that is off), `PARTIAL`, `MISSING`, `N/A` (does not fit
  this game, with the reason and what it maps to). `+ bug` marks a defect found while auditing.
- The game: a single-player, phone-first, upright three.js (WebGL2) toy for young kids, web and iOS (Capacitor).
  No avatar to steer, no combat, no server. Owner decision: networked multiplayer terms are N/A.
- `src/checklist.test.ts` fails `npm run check` if any term here has no row, no evidence, or an N/A with no reason.

## Game feel

| term | status | evidence | opportunity |
|---|---|---|---|
| Coyote time | HAVE | maps to catching it on the way home: squishy.ts earlyTap ends dizzy at once and keeps the touch; main.ts pointerdown routes touches when not home; flag inputBuffer | Tune the 2.5 s window from playtests. |
| Jump buffering | HAVE | bug fixed: squishy.ts hop() queues one mid-air hop (hopQueued) and a `crouching` guard stops the double boost; played on landing | none |
| Input buffering | HAVE | juice.ts InputBuffer (tested); squishy.ts early buffer plays a tap on arrival home; flag inputBuffer | Buffer pets and tickles too. |
| Hitstop | HAVE | juice.ts Hitstop (tested: 50 ms = 3 held frames, no time lost); squishy.ts update scales physics dt; on long-squish release and hard landings; flag hitstop | Frame-step capture on a phone to tune 20-60 ms. |
| Impact frame | HAVE | main.ts impactRing: one soft additive ring on the floor for 0.12 s where a hard toss lands, reused mesh (no allocation); flag impactFrame | Frame-step capture to tune. |
| Screen shake / trauma | HAVE | juice.ts Trauma, shake = trauma² (tested); main.ts frame applies after sway; fed by squishy impact events; off under reduced motion; flag trauma | Tune amplitude on device. |
| Camera lead / look-ahead | N/A | view.ts:31 fixed framing by design; nothing travels off screen | Maps to a small drift toward a tossed squishy, optional. |
| Camera damping / smoothing | PARTIAL | main.ts stepTray eased; bath zoom snaps (main.ts frameCamera) | Exponential, frame-rate independent ease for bath and zoom changes. |
| Acceleration curves | HAVE | squishy.ts return hops ease per hop via easeInOut (juice.ts, tested) | Same easing for friend hops (friends.ts). |
| Deceleration / friction curves | HAVE | squishy.ts:1034,1059-1071 restitution and pow(0.02,dt) friction | Expose per Feel so soft ones bounce less. |
| Air control | N/A | squishy.ts:817-842 no steering after a toss; no avatar | Maps to mid-air catch, see coyote time. |
| Variable jump height | HAVE | maps to toss strength: gestures.ts:131-136; squishy.ts:826-827 | Soften the min vy 6 for weak flicks. |
| Apex hang / gravity modulation | HAVE | juice.ts apexGravity (tested: rise takes longer than fall); squishy.ts hop and toss gravity; flag apexHang | Tune per softness. |
| Fast fall | N/A | no avatar or down input | Covered by gravity modulation. |
| Corner correction | N/A | no avatar or ceilings | none |
| Ledge forgiveness | N/A | flat floor, hard walls squishy.ts:1041-1056 | none |
| Step-up / step offset | N/A | friends.ts:630 hop around solids; no steps | none |
| Slope handling | N/A | flat floorY (view.ts:78) | none |
| Animation cancelling | HAVE | gestures.ts:66-74 hug cancels press; flick cancels press; squishy.ts earlyTap cancels the dizzy spell | Cancel return hops into a catch. |
| Animation principles | HAVE | squishy.ts:905 crouch anticipation; :664/:684 follow-through; main.ts pop overshoot | Squash on the flick release frame. |
| Squash and stretch | HAVE | bao.ts:187-191 volume-preserving; squishy.ts:837 | Stretch along velocity in flight. |
| Easing curves | HAVE | main.ts `ease`; ui.ts back-ease CSS; juice.ts easeInOut on return hops | Friend hops next. |
| Root motion | N/A | procedural bodies, no clips | none |
| Motion matching | N/A | no animation database | none |
| Inverse kinematics (IK) / foot planting | N/A | no limbs | none |
| Procedural animation | HAVE | squishy.ts:920-931 120 Hz springs; :1092-1131 idle fidgets; :1200 eye look-at | Strong already. |
| Ragdoll / active ragdoll | HAVE | maps to soft-body springs: squishy.ts:18-31, 672-688 per-finger dents | none |
| Juice | HAVE | squishy.ts:710-842 sound+face+fx+waves per gesture | A "calm" switch for sensitive kids. |
| Feedback layering | HAVE | every gesture now layers sound + face/fx + haptic: haptics.ts buzzFor table (tested) used by tap, press, squeeze ticks, release, stroke ticks, tickle, flick, hug, landings (squishy.ts haptic) and friend/visitor/baby taps (main.ts); flag feedbackLayers | Device tuning. |
| Haptics / rumble | HAVE | haptics.ts buzzFor: per-touch lengths, deeper squeeze and harder landing buzz firmer, softer squishies buzz less (tested); native.ts:39-51 maps to iPhone impact styles | Feel-test on a device. |
| Adaptive triggers | N/A | phones have no controller triggers; mapped to the squeeze haptic ramp (squishy.ts pressHold pressTick, haptics.ts) | none |
| Aim assist / magnetism | HAVE | maps to touch magnetism: main.ts grace radius on the main bun; main.ts magnet() tries 17 nearby points for babies and friends (juice.ts magnetOffsets, tested); flag touchMagnet | Tune the 26 px radius on small phones. |
| Input dead zones / response curves | HAVE | gestures.ts:19-22 HOLD_MS 190, MOVE_PX 12, flick 1000 px/s | Scale px thresholds by screen size. |
| Turn rate / sensitivity curves | N/A | no camera control; squishy.ts:774 drag spin only | none |
| Readability / telegraphing | HAVE | squishy.ts:1107-1111 yawn before sleep; :905 crouch; main.ts hint hand | none |
| Weight / heft | HAVE | feel.ts:30-67 one softness number drives every spring, and now haptic strength (haptics.ts soft scaling) | Tie sound pitch to softness. |
| Momentum preservation | HAVE | gestures.ts:131-136 release velocity → squishy.ts:827 | none |

Core loop as the code implements it: squish, pet, tickle, toss or hug your squishy for spring reactions and love;
100 love opens a box with a weighted new squishy (save.ts:21, boxes.ts). Meta: Book sets for hats, place jobs, daily
care, babies raised over a week, seasonal events.

## Fun and motivation

| term | status | evidence | opportunity |
|---|---|---|---|
| Core loop | HAVE | main.ts:138-144 five touches; squishy.ts:721-899; save.ts:21,220 | Keep every touch earning love. |
| Meta loop | HAVE | sets.ts, places.ts:110-112, care.ts:10-17, babies.ts, boxes.ts | Stars pile up with no use (save.ts:231): give them one. |
| Flow | PARTIAL | no fail states (care.ts:2-3) | Playtest 4-7 year olds for idle stretches. |
| Emergence | PARTIAL | friends.ts:1-5 meet and bounce; tosses | Friends react to tossed squishies and props. |
| Systemic design | HAVE | feel.ts one softness rule; nav.ts shared footprints; catalog.ts records; one shared rule makes any place prop pokeable (plainPokes.ts) | none |
| Affordance | HAVE | gestures.ts:1-3; squishy.ts dents under the finger | none |
| Signifiers | HAVE | ui.ts:159 Open wiggles; ui.ts:155 red dots; nursery thought bubbles | Pokeable props glint now and then. |
| Discoverability / secrets | HAVE | seasonal pokes (halloween.ts:1190, autumn.ts:1302) and now, the rest of the year, every place's own mid-sized props squash, spring back and say something (plainPokes.ts, tested; 5-24 props per place, counted in a browser); flag plainPokes | Hide rarer surprises (a prop that answers once a day). |
| Variable reward | HAVE | boxes.ts:9-70 weighted odds favour new squishies; visitors.ts rare passers-by | Short build-up for a rare box. |
| Intrinsic vs extrinsic motivation | HAVE | squishing is the reward; rewards layered on top | Keep it this way. |
| Mastery curve | N/A | cozy toy with no skill axis | Maps to wishes (wishes.ts); optional harder wishes. |
| Difficulty curve / pacing | PARTIAL | maps to reward pacing: fixed 100 love per box (save.ts:21) | Shorter early gaps, then widen. |
| Rubber-banding (difficulty) | N/A | nothing to win or lose | none |
| Risk vs reward | N/A | no risk by design for young kids | none |
| Meaningful choice | PARTIAL | pick 3 friends; play style shapes baby personality (babies.ts); cookies keep babies | Show a baby's personality forming. |
| Player agency | HAVE | save.ts keeps owned, names, hats, jobs, babies, care | Decorations that stay put. |
| Player expression | HAVE | naming (ui.ts:1777), hats, who is out | Decorate the squishy's box. |
| Sandbox / toybox | HAVE | free play after the tutorial | none |
| Environmental storytelling | PARTIAL | job props show progress (placeScenes.ts); seasonal dress all year: autumn, Halloween, winter and spring props in every place (autumn.ts, halloween.ts, seasonLook.ts) | Small story traces (an unfinished snowman, a picnic left behind). |
| Ambient life | HAVE | visitors.ts:1-5; friends.ts; autumn squirrel and leaves | Idle animals in the plain season. |
| Points of interest density | HAVE | friends, visitors, babies, seasonal pokes, and tappable props in every place all year (plainPokes.ts) | none |
| Weenies / landmarks | PARTIAL | maps to island places: island.ts:97-106 eight named places, title screen only | Make the island places tappable to travel. |
| Golden path | HAVE | main.ts:162-180 tutorial → box → hand at Open; :1524-1532 Care introduced once | Introduce Places, Book, Hats one at a time. |
| Breadcrumbing | HAVE | hint hand main.ts:1925-1947; nav dots ui.ts:155-157 | none |
| Onboarding / FTUE | HAVE | main.ts:138-193 five steps, dots, Skip | Spoken or animated cues for pre-readers. |
| Teach by doing | HAVE | main.ts:182-193 each step needs the real gesture | Re-teach hug and flick later. |
| Diegetic UI | HAVE | dirt.ts mud; baby thought bubbles; job props | none |
| Social presence | PARTIAL | gift.ts squishy mail links, no server | Show the gift arriving in the world. |
| Collections / completionism | HAVE | ui.ts:1831-1915 Book counts and set bars | "Next to find" hint. |
| Daily rhythm / day-night routines | PARTIAL | daily care and mud reset by day (care.ts, dirt.ts); the places now change through all four seasons (season.ts, seasonLook.ts) with their own music (music.ts winter/spring); no time-of-day lighting yet | Evening light and sleepy squishies at bedtime. |
| Photo mode | HAVE | photo.ts: camera button in the closet; snaps the 3D frame with every button left out; instant-photo card with Save on the web and hold-to-save in the app, nothing shared; scripts/photo.mjs checks a real picture comes back; flag photo | Poses and stickers; owner decision on a share sheet. |
| Replayability | HAVE | daily care, babies, visitors, sets; and now every season looks different: winter (snowmen, snowy pines, presents, snow) and spring (blossom trees, flowers, butterflies, petals) join autumn and Halloween (seasonLook.ts, tested; every place captured in both by scripts/seasons.mjs); summer stays as the places are | A summer look (sandcastles, fireflies). |

## Responsiveness

| term | status | evidence | opportunity |
|---|---|---|---|
| Perceived latency | HAVE | main.ts pointerdown dents the same frame and gives a contact haptic at once (flag feedbackLayers) | Contact squeak too. |
| Optimistic UI | N/A | no server; local save (native.ts:79-100) | none |
| Graceful degradation | HAVE | adaptive DPR; dt clamp; thumbs.ts try/catch; webglcontextlost keeps the page and reloads on restore (main.ts); boot never waits past 2.5 s (boot.ts) | none |
| Progressive enhancement | HAVE | audio.ts:363-369 `navigator.vibrate?.`; native.ts:24-31 Capacitor only in app | none |
| Skeleton screens / placeholders | PARTIAL | ui.ts:71 fixed 72 px thumb slots; empty img until rendered | Soft silhouette in empty slots. |
| Instant feedback | HAVE | dent same frame; touches while dizzy or flying home now giggle and buzz at once (squishy.ts earlyTap) | none |
| Debounce / throttle | HAVE | gestures.ts:103 tickle 450 ms; squishy.ts:777 purr; ui.ts:903-911 | Debounce hop requests (jump buffering bug). |
| Prefetching | HAVE | main.ts stepPrewarm builds each open place ahead of the first visit (placeScenes.ts placeBuilt); thumbs.ts queue | none |
| Loading masking | PARTIAL | index.html loading bun + loading.ts fade; place swap is instant (main.ts goPlace) | A puff wipe covering a first-visit build. |

## Interface

| term | status | evidence | opportunity |
|---|---|---|---|
| Progressive disclosure | HAVE | ui.ts:691 Care after tutorial; ui.ts:775 Spooky button only when needed | none |
| Information scent | HAVE | ui.ts:581-585 icon+label nav; ui.ts:1049 "n jobs to do" | "Island" reads unclear; consider "Home". |
| Visual hierarchy | HAVE | ui.ts:156,159 Open biggest, pink, wiggles | none |
| Gestalt principles | HAVE | ui.ts:150-155 shared nav shape, colour each | none |
| Fitts's law | HAVE | ui.ts:151,156 52-64 px thumb buttons | Check Book cells ≥48 px on small phones. |
| Hick's law | HAVE | five nav buttons + two floating | none |
| Recognition over recall | PARTIAL | tickle/flick/hug shown only in the tutorial (main.ts:138-144) | "Ways to play" picture card. |
| Consistency / standards | PARTIAL | close top-right in sheets (ui.ts:355,993) but top-left back + Done in the Book (ui.ts:235) | One close placement. |
| Mental model | HAVE | ui.ts:576 heart bar ends in a gift | none |
| Wayfinding | HAVE | a place badge is always on the closet screen with the place's picture and name, and opens the Places sheet (ui.ts .here, setPlace; main.ts goPlace); wraps clear of the corner buttons on narrow phones (checked at 360 and 390 px) | none |
| Minimap / compass | PARTIAL | maps to the island map: island.ts:97 names 8 landmarks on the title screen, but they are not the game's 5 places, so they don't travel yet; the place badge now shows where you are (ui.ts .here) | Owner decision: which island landmark goes to which place. |
| Waypoints / markers | HAVE | maps to the hint hand: ui.ts:1746; main.ts:1925-1947 | none |
| Contextual prompts | HAVE | main.ts baby "Tap it" toast; hand over Open | Pair toasts with icons/sound for pre-readers. |
| Focus states / controller navigation | PARTIAL | real buttons, some aria-labels (ui.ts:589,653,993); Escape only; no focus-visible | Focus rings, VoiceOver labels on nav and shelf. |
| Readable text at distance (legibility) | HAVE | maps to phone text size: hint 21 px, toast 17 px (ui.ts:163,314); a few 11-12 px (ui.ts:74,246,284) | Raise 11-12 px labels to 14 px. |
| Safe area / overscan | HAVE | env(safe-area-inset-*) throughout ui.ts; viewport-fit=cover | none |
| Accessibility | HAVE | reduced motion covers every UI animation, camera sway, shakes (ui.ts @media, main.ts calmMotion); one-finger hug (a long still press, gestures.ts HUG_HOLD_MS, tested; flag oneFingerHug); separate sound and music volume sliders, saved (ui.ts settingsSheet, audio.ts setVolume); safe areas; aria labels on nav, photo and place badge | Remapping is N/A on touch; colour-blind check of the care icons. |
| Localization | MISSING | lang="en" (index.html:2); strings hard-coded in main.ts/ui.ts | String table, Spanish first. |

## Multiplayer

All N/A by owner decision (single player, no server). Mapped forms are noted.

| term | status | evidence | opportunity |
|---|---|---|---|
| Client-side prediction | N/A | no networking; input applied locally each frame (main.ts frame) | single player |
| Server reconciliation | N/A | no server; save lives on the device (save.ts:1-2) | single player |
| Rubber-banding (network) | N/A | no remote state | single player |
| Entity interpolation | N/A | no remote entities | single player |
| Extrapolation / dead reckoning | N/A | no remote entities | single player |
| Lag compensation / rewind | N/A | nothing hits remotely | single player |
| Rollback netcode | N/A | single player | no peers to roll back |
| Authoritative server | N/A | closest is StoreKit as purchase authority (apple.ts:87-93) | no game server by decision |
| Tick rate | N/A | nothing is sent; sim runs at display rate | single player |
| Snapshot compression / delta encoding | HAVE | maps to move codes: deflate-raw + delta-coded seconds (move.ts:41-55,76-79), capped (move.ts:18) | none |
| Interest management / relevancy | N/A | no clients | single player |
| Jitter buffer | N/A | no packets | single player |
| Clock synchronization | N/A | daily care trusts Date.now() (save.ts:277); no peers | Optionally ignore big backwards clock jumps. |
| Input-to-photon latency | PARTIAL | frameStats.ts measures frame times (this branch); pointerdown→photon not measured | Log pointerdown→next frame on device. |
| Bandwidth budget | N/A | maps to move/gift link size, capped at MAX_CODE (move.ts:18) | single player |
| Cheat resistance | N/A + bug | single player; but move codes are unsigned and keep `got`, so a crafted code can pass isEarly (unlock.ts:51-54) | Clamp imported `got` before SELLING_FROM is set. |

## Systems correctness

| term | status | evidence | opportunity |
|---|---|---|---|
| Liveness | HAVE | boot.ts races the save restore against 2.5 s; mirror 1500 ms (mirror.ts:14); purchase timeouts (apple.ts:14,67) | Event-driven card queue (see Livelock). |
| Deadlock freedom | N/A | one JS thread, no locks | Only risk is the unbounded boot await (Liveness). |
| Livelock | HAVE | card queues no longer poll: main.ts whenFree/wakeFree resolves on the first frame the closet is free and no finger is down; a failed card no longer stops later ones (catch(keepGoing)) | none |
| Starvation | N/A | single-threaded event loop, no competing workers | none |
| Race conditions | HAVE | fixed this branch: `movingIn` blocks persist() during the 900 ms move-in reload (main.ts bringIn); press/hug ends always delivered (main.ts Gestures) | Keep tests on both. |
| Linearizability | N/A | no concurrent ops; Preferences.set is fire-and-forget (native.ts:92) | Serialize Preferences writes per key. |
| Serializability | N/A | no transactions | none |
| Eventual consistency | HAVE | bug fixed: saves carry born+rev (save.ts); combineSaves keeps the newer copy whole for the same save, so stale mirrors/Preferences copies no longer bring back spent items (move.ts); tested in move.test.ts and fuzz.test.ts | none |
| Idempotency | HAVE | bug fixed: movedIn records each other phone's rev, so a move link opened again gives nothing (move.ts combineSaves); gift links via giftsGot (gift.ts:92-99); property test in fuzz.test.ts | none |
| Atomicity | HAVE | whole save is one setItem (save.ts:208-214); box open is one sync block | none |
| Determinism | PARTIAL | logic takes an injected RNG (boxes, wishes); ~130 bare Math.random in visuals | One seeded RNG for game-state rolls. |
| Fixed timestep | PARTIAL | variable dt clamped to 1/20 s (main.ts frame); springs substep at 120 Hz (squishy.ts:920-931) | Enough for a toy; keep. |
| Floating-point determinism | N/A | no replay, lockstep or cross-device sim | none |
| Large-world coordinates / origin rebasing | N/A | small room scenes near the origin | none |
| Invariants | HAVE | parseSave normalizes every save (save.ts); fuzz.test.ts checkSave asserts caps, active∈owned, team⊂owned, unique babies/mail on fuzzed and merged saves | Runtime assert in test builds. |
| Vacuously true | PARTIAL | checklist.test.ts asserts 308 terms exist (not an empty pass); CI never runs vite build | Add the build to CI. |

## Testing

| term | status | evidence | opportunity |
|---|---|---|---|
| Fuzzing | HAVE | fuzz.test.ts: 1000 seeded random/wild saves through parseSave, 200 broken move codes and gift links | Raise counts in a nightly run. |
| Property-based testing | HAVE | fuzz.test.ts: merges never lose a squishy, keep every rule, give a phone's save once, and are identity on themselves (seeded; shown to fail without the fix) | Add shrinking (fast-check) if a failure is hard to read. |
| Golden / snapshot tests | HAVE | fuzz.test.ts snapshot of the poster save format and an encode/decode round trip | Fixtures for older save versions. |
| Regression gates | PARTIAL | .github/workflows/check.yml typecheck+vitest; checklist gate (this branch); bench/baseline.json p99 compare (scripts/bench.mjs) not yet in CI | Run the build and bench in CI. |

## Performance

| term | status | evidence | opportunity |
|---|---|---|---|
| Frame budget | HAVE | per-part CPU time per frame (squishy, friends, visitors, babies, place, fx, render) in frameStats.ts Sections, on the frameHud and in bench.mjs output; frame times p50/p99 against 16.6 ms | Record on a real iPhone. |
| Frame pacing | PARTIAL | frameStats.ts ring buffer (this branch); no alternation metric | Count long/short alternation. |
| Percentile frame times (p99 / 1 % lows) | HAVE | frameStats.ts p50/p95/p99/1% low/hitches; window.__frames; ?flags=frameHud; scripts/bench.mjs | Record on a real iPhone. |
| Hitches / stutter | PARTIAL | frameStats.ts hitch count; thumbs.ts:79-87 spreads work; no shader prewarm | Prewarm shaders; 1 thumbnail per frame. |
| CPU-bound vs GPU-bound | PARTIAL | bug fixed: stepPace no longer drops resolution for iOS Low Power Mode's steady 30 fps cap (main.ts stepPace uses frameStats p50/p95); no GPU timers on iOS WebKit | CPU section timings. |
| Bandwidth-bound / fill-rate-bound | PARTIAL | adaptive DPR; MSAA at DPR 2 (main.ts:91-95) | Cap DPR ~1.5 on 3x phones. |
| Draw calls | PARTIAL | measured per place by scripts/drawcalls.mjs (107-174 calls, 75-82k triangles) and on the frameHud; flat floor decals now batched (batch.ts, tested): table 107 → 91, beach 131 → 127; the rest are props and squishies that move or answer taps; flag batching | Share materials per colour so more can merge. |
| State changes | PARTIAL | materials shared via once() (autumn.ts:322); many one-off materials | Share materials per colour. |
| Instancing / batching | HAVE | InstancedMesh autumn.ts:180,362,624,1184; halloween.ts:406,447,581 | Instance bath suds (bath.ts:324-329). |
| GPU-driven rendering | N/A | WebGL2 has no compute or indirect | Substitute: CPU instancing, merged geometry. |
| Indirect draws | N/A | not available in WebGL2 on phones | Substitute: InstancedMesh.count / BatchedMesh. |
| LOD (level of detail) | PARTIAL | measured first: friends' soft-body deform costs ~0.7 ms of CPU per frame and the main squishy ~0.2 ms (frameStats.ts Sections, bench cpu); friends already reshape every other frame and squash cheaply (friends.ts:162,298); a lighter grid would save little | Revisit only if a phone profile shows deform matters. |
| HLOD | PARTIAL | static flat decals merged per look into one mesh per place (batch.ts batchDecals); props stay separate because they are tappable (plainPokes.ts) or animate for jobs | Merge props that are neither. |
| Impostors | MISSING | thumbs.ts renders offscreen already | Sprite cards for far crowds. |
| Culling (frustum, occlusion, distance, small-object) | PARTIAL | three.js frustum culling; autumn.ts:181,1188 turn it off; far plane 60 | Hide props beyond fog end. |
| Hierarchical Z-buffer (HZB) | N/A | needs compute and depth pyramids; scenes are tiny | none |
| Streaming | HAVE | places are built in quiet moments one every 1.5 s and cached (main.ts stepPrewarm, placeScenes.ts:1455) | none |
| Asset compression (texture, mesh) | N/A | all textures drawn on canvas at runtime; no files to compress | Watch memory: 1024x512 face per squishy (face.ts:21). |
| Shader precompilation / pipeline cache | HAVE | main.ts stepPrewarm: in quiet moments builds the next unbuilt place and renderer.compileAsync's it; scripts/firstvisit.mjs: programs compiled during first visits 5 → 1; flag prewarm | Prewarm squishy finishes too. |
| Shader permutations | PARTIAL | many MeshPhysical combos; glitter cache key (squishy.ts:1468) | A few material templates. |
| Register pressure / occupancy | N/A | no GPU profiler on iOS WebKit | Cheaper material for far squishies instead. |
| Async compute | N/A | not in WebGL2 | none |
| Time slicing / amortization | HAVE | thumbs 2/frame (thumbs.ts:79); face redraw on change (squishy.ts:1206); cheapSquash on friends | 1 thumbnail per frame. |
| Job system / multithreading | MISSING | all deform on the main thread (squishy.ts:1360-1366) | Worker for friend deform, low priority. |
| Data-oriented design / cache locality | PARTIAL | Float32Array grids, scratch vectors (squishy.ts:212-217,1388) | Fine. |
| Memory pools / allocation-free frames | PARTIAL | fx.ts sprites (with their materials) now pooled per kind, up to 40 (flag pools); Puffs dispose materials; frameStats ring alloc-free; fx.ts still makes a velocity Vector3 per particle | Pool velocities too; heap snapshot check. |
| Dynamic resolution / upscaling | HAVE | main.ts stepPace steps DPR | Fix the Low Power misread. |
| Variable rate shading (VRS) | N/A | not in WebGL2 | Substitute: lower DPR. |
| Profiling / GPU timers | PARTIAL | frameHud shows p50/p99/1% low, DPR, draw calls, triangles and shader programs; no GPU timers (not on iOS WebKit) | CPU section timings. |
| Overdraw | PARTIAL | many transparent layers: halos, face patch, bubbles, fx | Count layers in bath and Halloween. |
| Thermal throttling | MISSING | no soak test | 20-minute iPhone soak with frameHud logging. |

## Light

| term | status | evidence | opportunity |
|---|---|---|---|
| PBR (physically based rendering) | HAVE | MeshStandard/Physical (squishy.ts:326, scene.ts:135) | Keep. |
| Linear colour space | HAVE | CanvasTextures tagged sRGB (scene.ts:22); sRGB output (main.ts:99) | Keep. |
| HDR rendering | PARTIAL | tone mapping in shader (main.ts:97); no float target | Fine without post. |
| Global illumination (GI) | PARTIAL | hemisphere ground colour per place as fake bounce (scene.ts:124,199-200) | SH LightProbe per place. |
| Multi-bounce GI | MISSING | none | Baked probe per place. |
| Path tracing | N/A | WebGL2 phone, no hardware RT | Offline renders as look reference only. |
| Ray tracing (hardware ray queries) | N/A | not available in WebGL2 on phones | Substitute: blob shadows + IBL. |
| BVH / BLAS / TLAS | N/A | no ray tracing on the platform | none |
| Radiance cache / irradiance cache | MISSING | none | SH probe from each place's sky. |
| DDGI (dynamic diffuse GI probes) | N/A | needs compute and RT | Substitute: static LightProbe. |
| Surfels | N/A | needs compute | none |
| Voxel GI | N/A | needs 3D compute | none |
| Screen-space GI (SSGI) | N/A | full-screen pass too costly on phones for a stylised look | Hemisphere bounce instead. |
| ReSTIR (DI / GI) | N/A | needs RT | none |
| Importance sampling | N/A | handled inside PMREM by three.js | none |
| Next-event estimation | N/A | no path tracer | none |
| Russian roulette | N/A | no path tracer | none |
| Light probes / reflection probes | MISSING | one global RoomEnvironment (scene.ts:118-121) | Probe per place matching its sky. |
| Image-based lighting (IBL) | PARTIAL | PMREM RoomEnvironment 0.55 (scene.ts:119-121); island has none (island.ts:327) | PMREM from each place's sky; island env. |
| Area lights | MISSING | key/rim directional (scene.ts:126-131) | Hemisphere is enough; RectAreaLight too heavy. |
| Photometric lights / IES profiles | N/A | stylised art direction, no real fixtures | none |
| Light clustering / tiled lighting | N/A | 3-4 lights, forward | none |
| Emissive surfaces | PARTIAL | glow only (halloween.ts:1139, autumn.ts:1251); island PointLight in October (island.ts:172) | Additive ground pool under lanterns. |
| Caustics | PARTIAL | bath water carries a drifting caustic net as an emissive map (bath.ts causticTex, update); flag caustics; from the play camera it is mostly hidden by the squishy and suds (bench capture) | Project the pattern onto the tub floor where it shows. |
| Physically based sun and sky intensity | N/A | stylised, hand-tuned per place (scene.ts:203-206) by design | none |

## Shadows and darkness

| term | status | evidence | opportunity |
|---|---|---|---|
| Shadow maps | MISSING | shadowMap never enabled; squishy.ts:220 castShadow false | Optional 512 map, hero only. |
| Cascaded shadow maps | N/A | scenes are a few metres across; one map would do | none |
| Virtual shadow maps | N/A | not available in WebGL2 on phones | none |
| Ray-traced shadows | N/A | not available in WebGL2 on phones | Substitute: blob shadows. |
| PCF / PCSS soft shadows | MISSING | no shadow maps | PCFSoft if a map is added. |
| Contact shadows | HAVE | squishies: radial blob shrinking with height (scene.ts:67-76; main.ts frame); props: soft contact shadow under each standing prop (contact.ts) | Darker tight core for the hero. |
| Shadow bias / acne / peter-panning | N/A | no shadow maps | none |
| Ambient occlusion (SSAO / GTAO / RTAO) | MISSING | painted lines only (skin.ts:72-90) | Baked vertex AO on props. |
| Specular occlusion | MISSING | none | Comes with vertex AO. |
| Bent normals | N/A | no AO maps to derive them from | none |
| Capsule shadows (characters) | PARTIAL | blob per friend/visitor (nursery.ts:106, visitors.ts:232) | Stretch with squash. |

## Materials and surfaces

| term | status | evidence | opportunity |
|---|---|---|---|
| BRDF | HAVE | three.js standard/physical | Keep. |
| GGX / microfacet model | HAVE | built in | Keep. |
| Multi-scatter / energy compensation | HAVE | three.js IBL multi-scatter | Keep. |
| Clear coat | HAVE | squishy.ts:312-322; bath.ts:84; hatModels.ts:23 | Drop on far squishies. |
| Sheen | HAVE | squishy.ts:314-316; hatModels.ts:24 | Keep. |
| Anisotropy | N/A | no hair or brushed metal in the style | none |
| Subsurface scattering (SSS) | HAVE | fake SSS: edges facing away from the eye glow with the body's blush colour, as light soaked into a gummy toy (squishy.ts addSoftGlow, one emissive term, chained after glitter); all five finishes compile (browser check); visual check: 0.2-0.4% of pixels change, side-by-side reviewed; flag sss | Tune strength per softness. |
| Translucency / transmission | PARTIAL | bubbles/water by opacity (bath.ts:263,319) | Fresnel alpha, no extra pass. |
| Thin-film interference | HAVE | iridescence on bubbles (bath.ts:263; placeScenes.ts:231) | Keep. |
| Fresnel | HAVE | built in + clearcoat | Keep. |
| Roughness / metalness workflow | HAVE | scalar roughness/metalness (squishy.ts:321-322) | Fine for the style. |
| Normal mapping | MISSING | none | Tiny tiling normal for bamboo/knit/felt. |
| Parallax occlusion mapping (POM) | N/A | too costly on phones for flat stylised props | none |
| Displacement / tessellation | N/A | CPU vertex deform instead (squishy.ts:1360) | none |
| Detail maps | MISSING | none | Fine grain on hero close-ups. |
| Triplanar mapping | N/A | no terrain or arbitrary meshes needing it | none |
| Texture bombing / anti-tiling | MISSING | 256 px water tile repeats across the sea (placeScenes.ts:300-321) | Two blended scroll offsets. |
| Decals | HAVE | face patch with polygonOffset (squishy.ts:229-243); mud bits (squishy.ts:394) | Keep. |
| Weathering / wear masks | PARTIAL | gameplay mud (dirt.ts) | none |
| Wetness / puddles | HAVE | squishy.ts setWet: smoother roughness and fuller clearcoat in the bath and for 20 s after, drying out (uniforms only, no recompile); main.ts frame; flag wet | Wet footprints on the floor. |
| Snow / dust accumulation | PARTIAL | winter: snow caps on every pine tier and patches of snow on the ground (seasonLook.ts snowyPine, snowPatch); existing props stay snow-free | A world-normal snow mask on place props in winter. |
| Texel density | PARTIAL | face 1024x512 next to 256 textures | Halve faces on non-hero squishies. |
| Virtual texturing | N/A | tiny texture set | none |
| Scanned / photogrammetry materials | N/A | stylised art | none |
| Material layering / blending | N/A | single-layer stylised materials | none |

## Reflections

| term | status | evidence | opportunity |
|---|---|---|---|
| Screen-space reflections (SSR) | N/A | full-screen pass too costly on phones | PMREM instead. |
| Ray-traced reflections | N/A | not available in WebGL2 on phones | PMREM instead. |
| Planar reflections | MISSING | none | Flipped faint sprite under the bath duck. |
| Reflection probes / box projection | PARTIAL | one global RoomEnvironment (scene.ts:120) | PMREM per place. |
| Glossy reflections | HAVE | prefiltered PMREM | Keep. |
| Hybrid reflections | N/A | no SSR or RT to combine | none |

## Sky, air and water

| term | status | evidence | opportunity |
|---|---|---|---|
| Physically based sky / atmospheric scattering | N/A | stylised 16x512 gradient (placeScenes.ts:85-94) by design | Dither the gradient. |
| Aerial perspective | PARTIAL | linear Fog per place (scene.ts:183-191) | Tint fog toward the horizon. |
| Volumetric fog / froxels | N/A | needs compute | Soft fog cards. |
| God rays / light shafts | MISSING | halo sprites only (halloween.ts:104; autumn.ts:286) | Additive shaft cards. |
| Volumetric clouds | N/A | needs raymarching; sphere clouds fit the style (placeScenes.ts:930) | Billboard puffs. |
| Participating media | N/A | no volumetrics on the platform | none |
| Height fog | MISSING | none | Height term in the fog chunk. |
| Rain / rain streaks / splashes | MISSING | none | Gentle rain day as a seasonal dress. |
| FFT ocean | N/A | needs compute | Scrolling textures (placeScenes.ts:852). |
| Foam / whitecaps | PARTIAL | sliding foam strip (placeScenes.ts:368-379); island foam rings (island.ts:348) | Good. |
| Shoreline wetness | HAVE | wet edge follows the wave (placeScenes.ts:542,564) | Good. |
| Underwater scattering / absorption | N/A | no underwater view | none |
| Refraction | MISSING | flat transparent bath water (bath.ts:319) | UV wobble on the bath water. |

## Camera

| term | status | evidence | opportunity |
|---|---|---|---|
| Tone mapping (ACES / AgX) | HAVE | NeutralToneMapping (main.ts:97-98; thumbs.ts:28) | Keep. |
| Exposure / eye adaptation | PARTIAL | fixed 1.0 (main.ts:98) | Not needed indoors. |
| Colour grading / LUT | PARTIAL | grading through per-place light tints (scene.ts:199-206) | Keep. |
| White balance | PARTIAL | key/rim colours per mood (scene.ts:203-205) | none |
| Physical camera (aperture, shutter, ISO) | N/A | stylised fixed camera | none |
| Depth of field / bokeh | MISSING | none | Pre-blurred backdrop texture, no post pass. |
| Motion blur | N/A | motion comfort for kids; slow camera | none |
| Bloom / glare | PARTIAL | faked with halo sprites | Keep halo cards. |
| Lens flare | N/A | no bright sun in view; style | none |
| Chromatic aberration | N/A | blurs a kids' toy look for no gain | none |
| Vignetting | HAVE | CSS radial overlay (ui.ts .vignette, main.ts), no GPU cost; flag vignette; before/after in bench/shots | Tune strength per place. |
| Film grain / sensor noise | N/A | clean toy look | none |
| Lens distortion | N/A | clean stylised toy look | none |
| Halation | N/A | clean stylised toy look | none |
| Image stability | HAVE | MSAA on; glitter flecks fade below pixel size (squishy.ts addGlitter) | none |

## Anti-aliasing and temporal

| term | status | evidence | opportunity |
|---|---|---|---|
| TAA (temporal anti-aliasing) | N/A | MSAA is enough; TAA ghosting on soft toys | none |
| TAAU / temporal upscaling | N/A | adaptive DPR covers it | none |
| MSAA / FXAA / SMAA | HAVE | antialias: true (main.ts:91; thumbs.ts:25) | Consider off at DPR 2. |
| Ghosting | N/A | no temporal AA | none |
| Disocclusion | N/A | no temporal AA | none |
| Motion vectors | N/A | nothing temporal consumes them | none |
| Denoising (SVGF / a-trous) | N/A | no noisy RT signal | none |
| Specular aliasing | HAVE | glitter flecks fade by fwidth(gp) once a fleck is under about a pixel (squishy.ts addGlitter); shader compile checked in a browser | none |
| Mip mapping | HAVE | three.js default; face regenerates mips (squishy.ts:1218) | Fine. |
| Anisotropic filtering | HAVE | main.ts softenImage raises every scene texture to 4x anisotropy (face and skin already 4x, squishy.ts:228,302); flag softImage | none |
| Temporal stability / flicker | HAVE | MSAA; glitter flecks no longer shimmer when small (squishy.ts addGlitter fwidth fade); dithering on gradients (main.ts softenImage) | none |
| Blue noise / dithering | HAVE | main.ts softenImage sets dithering on every scene material once (gradient skies and fog no longer band); flag softImage | none |

## Geometry and detail

| term | status | evidence | opportunity |
|---|---|---|---|
| Virtualized geometry / meshlets | N/A | not available in WebGL2 on phones | Merged static meshes. |
| Mesh shaders | N/A | not available in WebGL2 on phones | Instancing. |
| Alpha to coverage | HAVE | main.ts softenImage turns on alphaToCoverage for cut-out materials (autumn leaves, autumn.ts:130) under MSAA; flag softImage | none |
| Alpha testing vs alpha blending | HAVE | leaves cut out; glass/particles blended | Keep. |
| Order-independent transparency | N/A | renderOrder sorting is enough at this layer count | none |
| Hair and fur strands | N/A | felt uses sheen instead (style) | none |
| Cloth simulation | PARTIAL | procedural sail and flag waves (placeScenes.ts:855-869) | Good enough. |
| Skinning / blend shapes | PARTIAL | custom CPU soft-body deform (squishy.ts:1335-1367) | Fits the game. |
| Silhouette detail | HAVE | 96x64 body grid (bao.ts:6-7); 72-segment steamers (scene.ts:245) | Fewer segments in the back. |
| Bevelled edges / edge wear | HAVE | ExtrudeGeometry bevels (parts.ts:56; hatModels.ts:699; island.ts:279) | Keep. |

## Nature

| term | status | evidence | opportunity |
|---|---|---|---|
| Foliage translucency | MISSING | none | Back-light boost on canopy blobs. |
| Wind animation (trunk, branch, leaf) | PARTIAL | one sine per canopy (autumn.ts:776-783); garland sway (autumn.ts:632) | Two frequencies + shared gust. |
| Grass blades | MISSING | island grass is a squashed sphere (island.ts:359-361) | Instanced tufts at the rim. |
| Procedural scattering | PARTIAL | hash-placed leaf piles and trees (autumn.ts:343-365,1319) | Fine. |
| Biome / ecotope rules | N/A | hand-placed stylised places | none |
| Tree growth models (space colonization, L-systems) | N/A | blob trees fit the toy style (autumn.ts:325) | none |
| Leaf litter | HAVE | falling leaves settle and fade (autumn.ts:241-258); leaf piles (autumn.ts:343) | Keep. |
| Terrain blending | HAVE | a soft contact shadow under every prop standing on the floor, batched into one draw call per place (contact.ts groundContacts, tested; batch.ts); living-room before/after shows the TV stand, sofa and shelf grounded; flag contactShadows | AO rings for props on slopes (none yet). |
| Erosion / hydrology | N/A | no terrain | none |

## Audio

| term | status | evidence | opportunity |
|---|---|---|---|
| Spatial audio / HRTF | HAVE | audio.ts heardAt/out: friends, visitors and babies are heard from their side of the screen through a few shared StereoPanners (voices.ts panBucket, tested); HRTF is overkill for a 2D phone view; flag spatial | none |
| Occlusion / obstruction | N/A | single-room scenes | none |
| Reverb zones / convolution reverb | HAVE | audio.ts setRoom: generated-impulse ConvolverNode, faded in for the bath (main.ts startBath/endBath); flag reverb | Small reverb for the living room. |
| Doppler effect | N/A | no fast movers | Optional pitch bend on tosses. |
| Ambience beds | HAVE | audio.ts setAmbience: looping filtered-noise bed per place (swelling waves at the beach and boat, soft room tone indoors) with crossfades, started on goPlace; flag ambience | Per-season beds (crackle in autumn). |
| Randomized variation (pitch, volume) | HAVE | squeaks already varied (squishy.ts:727,1065); boing, thud, chime and pop now nudged ±4% (audio.ts nudge, voices.ts vary, tested); flag soundVariation | Vary each poke type. |
| Audio LOD | N/A | few simultaneous sounds | none |
| Adaptive / dynamic music | HAVE | music.ts melody(): procedural music-box tunes per mood (plain, autumn, halloween, bath), always in scale, phrases end home, a new variation each loop (tested); audio.ts setMusic schedules ahead on the audio clock and crossfades; follows season, bath and the sound toggle; flag music | Duck under chimes; owner decision on default. |
| Sound priority / voice limiting | HAVE | voices.ts allowVoice caps new sounds at 8 per 250 ms (tested), applied in audio.ts ready(); master compressor (audio.ts:25); flag voiceLimit | Priority classes (chimes over squeaks). |

## Production and quality

| term | status | evidence | opportunity |
|---|---|---|---|
| Kill switches / feature flags | HAVE | src/flags.ts registry, ?flags=name:off or localStorage, tested in flags.test.ts (this branch) | Every new feature gets one. |
| A/B captures | HAVE | every feature has a switch, so ?poster&flags=name:off vs on gives matched captures (bench/shots/look-ab.png); bench.mjs --flags compares frame times | Automate per PR. |
| Blind review | MISSING | none | Randomized side-by-side picks for look changes. |
| Reference matching (photo targets) | MISSING | no reference folder | Real squishy-toy photos next to renders. |
| Look development | HAVE | ?lookdev opens a neutral turntable of one squishy in every finish under the game's own lights (lookdev.ts, routed in boot.ts, never loaded by the game); ?lookdev=wet shows them fresh from a bath; combine with ?flags= to compare a switch; captured without errors | Add a toy photo beside each for reference matching. |
| Telemetry / heatmaps | PARTIAL | start time only via tag:game-ready (ready.ts:17-26), nothing personal | Aggregate counts only, Kids-category safe. |
| Playtesting | MISSING | no playtest notes | Dated note per kid session. |
| Crash reporting | PARTIAL | errors.ts keeps the last 20 errors on the device (localStorage squishy-errors, window.__errors) for the whole session, tested; nothing is sent (kids' privacy) | Send a count only via the tag channel, after a Kids-category review. |
| Bisecting regressions | PARTIAL | small numbered PRs + CI make `git bisect run npm run check` workable | Failing test first, then bisect. |
| Visual regression testing | PARTIAL | scripts/visual.mjs renders spring, autumn and Halloween stills with the clock paused and Math.random seeded (0.05% run-to-run noise) and compares with bench/golden; shown to fail when a look switch is turned off (vignette:off 3-9% changed); local only, not yet in CI (goldens are tied to one Chromium build) | Run in CI on a pinned browser image. |

## Totals

| status | terms |
|---|---|
| HAVE (of which 0 behind a switch that is off) | 122 |
| PARTIAL | 59 |
| MISSING | 26 |
| N/A for this game | 101 |
| **total** | **308** |

Bugs found while auditing: 1.

| section | HAVE | PARTIAL | MISSING | N/A |
|---|---|---|---|---|
| Game feel | 24 | 1 | 0 | 12 |
| Fun and motivation | 21 | 8 | 0 | 3 |
| Responsiveness | 6 | 2 | 0 | 1 |
| Interface | 13 | 4 | 1 | 0 |
| Multiplayer | 1 | 1 | 0 | 14 |
| Systems correctness | 7 | 3 | 0 | 6 |
| Testing | 3 | 1 | 0 | 0 |
| Performance | 7 | 14 | 3 | 7 |
| Light | 2 | 5 | 4 | 14 |
| Shadows and darkness | 1 | 1 | 4 | 5 |
| Materials and surfaces | 11 | 4 | 3 | 7 |
| Reflections | 1 | 1 | 1 | 3 |
| Sky, air and water | 1 | 2 | 4 | 6 |
| Camera | 3 | 4 | 1 | 7 |
| Anti-aliasing and temporal | 6 | 0 | 0 | 6 |
| Geometry and detail | 4 | 2 | 0 | 4 |
| Nature | 2 | 2 | 2 | 3 |
| Audio | 6 | 0 | 0 | 3 |
| Production and quality | 3 | 4 | 3 | 0 |
