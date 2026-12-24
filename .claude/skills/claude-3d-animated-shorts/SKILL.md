---
name: claude-3d-animated-shorts
description: Make vertical (9:16) animated story Shorts with Styx camera-facing characters, lit Three.js sets, frame-addressed effects, captions and narration. Use when asked for a 3D animated short, a RicksClips-style video, or to extend this engine.
---

# Claude 3D Animated Shorts

For cinematic shorts follow the repository's [cinematic guide](../../../CINEMATIC.md). Offer five original topics, wait for a choice, draft the script and wait for the user's recording. Skip steps already satisfied. Use measured narration timings to prepare the story input for `new-episode.cjs <name> --cinematic <story.json>`. Review and customize staging before export. The procedural preset is self-contained. Apply the asset standards for any external models or textures. Technical test renders can use the silent built-in example.

Follow the shared cross-agent standards in [PRODUCTION_STANDARDS.md](../../../PRODUCTION_STANDARDS.md). The workflow extends `mromidev/claude-animated-shorts` (see `upstream-2d/SKILL-2d.md`) on the local Three.js + Blender GLB renderer and the Styx scene created by `engine/production/new-episode.cjs`. Use original stories, real 3D architecture, lit character shading, and performances suited to the brief.

## Choose a workflow

- **Existing Office Click demo:** Render the fixed 10-second silent skit with the project README command. Keep its existing scene and timing. Skip the script, voice, captions and sound passes unless requested. For demo edits, review the changed shots and playback before export.
- **New short:** Start with the [production workflow](references/production-workflow.md) and author a validated frame-addressed episode plan. Use the requested language, duration, audience and audio requirements. Default to high energy for entertainment. Match the pace to the story and honor explicit user overrides. Use the production runner for the complete animatic, selective rerenders and checked final export.

Use `engine/production/new-episode.cjs <episode-name>` at the start of a new production. Keep every episode’s scene, plan, source media and renders in the external workspace it returns. Open an existing episode from its external folder for revisions. Keep Git commits scoped to reusable engine files, shared assets and guides.

## Default production workflow

1. **Develop the story.** Research factual claims and collect environment references. Write at least five genuinely different hooks. Score them for clarity, curiosity, visual potential, emotional relevance, originality and accuracy. Choose one whose payoff the story delivers. State what the audience sees, learns and feels beside each spoken line.
2. **Lock the master clock.** Use the supplied or generated narration as the timing authority. Fit the script to the delivery and capture actual word timings. Define meaningful visual beats, shots, reusable asset IDs and the animation, camera, effects, sound and caption tracks on one frame timeline. Keep a short's first frame active and legible. Choose shot duration from the action and line delivery.
3. **Direct and stage.** Choose a framing for each attention target. Choreograph anticipation, action, physical consequence and reaction. Match pupils, head, torso, hands and prop contacts. Reuse the same rig and set. Use measured comparisons, diagrams and physical demonstrations when they clarify the idea. Make all per-frame state reproducible by seeking directly to a frame.
4. **Cut and mix.** Move the camera through a readable arc where the action continues. Preserve screen direction and attention through motivated cuts. Keep page flips out of the workflow. Key particles, accents and Foley to contact frames. Use outlined, phone-safe captions from actual narration timing with optional meaningful emphasis.
5. **Review, then export.** Render the whole low-resolution animatic with the same timeline and audio. Review the first second, each transition, the main pose and every payoff. Revise the plan or scene and render again. Export only after structural validation, a complete decode and a motion scan. Inspect framing, occlusion, materials, continuity and sync by eye. Record purposeful holds and remaining defects.

## Pace, camera and performance defaults

- Open on the problem, surprise, or consequence already in motion. Make it readable in the first second. Give context during an action and show the first complication as early as the narration allows. In setup and escalation, aim for a meaningful visual change about every one to two seconds. An actor discovering an object or a move revealing an obstacle counts. Preserve the pace of supplied dialogue and give deliberate suspense, reactions and payoffs enough room to land.
- Give each major camera move an initial view, a subject to follow, and a new piece of information at its endpoint. Vary the move across the sequence. Use a lateral track past foreground objects for depth, a tilt that follows a falling prop, a short orbit that exposes an occluded reaction, or a low-to-high crane that establishes scale. Choose the direction from the action. Ease the start and arrival, keep the subject readable, and use smooth 3D repositioning or a cut on action at the handoff. Use whip pans sparingly for a clear change in attention.
- Block the actor's objective, anticipation, action, contact and reaction before refining the camera. Lead a turn with the eyes, follow with the head and torso, then let clothing or hair settle. Plant or transfer weight before a reach. Set hand and foot goals against the actual prop or ground. Vary reactions with the character and stakes. Show a visible reaction to consequential events even in fast sections.
- Tie effects to a physical contact or a story reveal. Place the effect at its source and let motion, light, debris or particles follow the action and decay. Use effects to clarify a beat and reserve the strongest accent for the payoff.
- In the animatic, scrutinize the first few seconds and each stretch that repeats the same framing, action or camera move. Shorten or reblock stretches that convey no new information. Check edits again at phone size with sound.

## 1. Story
1. Open on a visible action or surprising result. Make the subject and stakes clear in roughly the first three seconds.
2. Give only the context needed to follow the cause and effect. Show the decisive action, hold long enough for the reaction to register, and land the payoff.
3. For true stories, keep a source beside each consequential claim. Verify names, dates, numbers and quotations. Use clearly framed dramatization for invented dialogue and qualify disputed claims. Use figures or analogies when they clarify the story.
4. Test the end against the opening. Use a loop if it reads naturally and preserves the meaning of the payoff.

Use the requested runtime. For a narrated short with no specified length, start around 35–45 seconds and time an actual read in the requested language. Trim the script if it rushes the action or crowds the captions.

## 2. Styx characters and effects

Use the [Styx performance and set handoff](references/production-workflow.md#styx-performance-and-set-handoff) for native hands, prop anchors, supported infant staging, height continuity, Blender environments, and Foley. Apply the shot review across the whole film, including background performances and held contacts.

Use `createStyxActor(scene, {who, p, act, expr, lf, gaze})` from `/styx/characters.mjs`. Use cast.json to design a lead for each story. Register each design with defineStyxCharacter and choose a Styx base to retain the rig, materials, and facial animation. Change the actor’s `state` at the current frame to direct acting, expressions and gaze. `getAnchor` returns world coordinates for `head`, `leftHand`, `rightHand`, `leftFoot` or `rightFoot` after posing.

Use `makeEpisodePost(renderer, scene, camera, { litCharacters: true, vignette: false, bloom: 0.05 })` for physically lit, shadow-casting & shadow-receiving Styx characters (preserving pure white stickman faces with realistic lit vs shadowed sides), ambient occlusion, focus, and restrained bloom. Use `applyHdriEnvironment` and `configureShadowLight` from `/styx/lighting.mjs`, `loadStyxSet` and `loadStyxProp` from `/styx/set-model.mjs`, `seatStyxActor` from `/styx/styx-motion.mjs`, and `makeStyxEffects` for procedural wind and debris. Set `{ litCharacters: false }` only when an older scene requires legacy unlit Styx cards.

Browser-research real architectural references and download commercially usable CC0/CC-BY 3D models, HDRIs, and PBR textures (Poly Haven, Kenney, Quaternius, ambientCG, OpenGameArt, downloadable Sketchfab) without bypassing logins or paywalls. Record every external asset in `<episode>/assets-manifest.json` and validate/generate `ASSET_SOURCES.md` via `engine/production/assets-manifest.cjs`. Separate wall, frame, door, and decal planes (`>= 0.05 m`) in Blender to avoid Z-fighting.

Migrated scenes use the old clips for pose and prop anchors. Author new scenes with Styx actors. Use the viewer or short preview renders to inspect the cast from several angles.

## 3. Sets, living environments and composition
- **Three-layer spatial depth (mandatory for every wide & medium shot):**
  - **Foreground:** framing architectural elements, railings, café tables/chairs, flowerpots, streetlamps, or railings that establish perspective and parallax without blocking character faces.
  - **Midground:** main characters, story props, active storefronts/sidewalks, parked or moving period vehicles, and strolling background NPCs.
  - **Background:** iconic landmarks framed naturally by multi-story architecture, trees, distant city skyline, layered drifting clouds, and subtle flying birds.
- **No empty stages:** Avoid uninterrupted flat ground planes, isolated landmarks, blank solid-color cyan skies, or featureless boxes. Use `/styx/environment.mjs` (`createSkyDome`, `applyEnvironmentLighting`, `createSwayingTree`, `createFlowerpot`, `createParkBench`, `createDecorativeFence`, `createVintageBicycle`, `createSteamWisps`, `staggeredActivity`) to build a natural gradient sky dome, warm daylight, atmospheric perspective, and staggered background motion.
- **Living background activity:** Keep trees swaying gently, awnings/newspapers reacting to breeze, clouds drifting, steam rising from hot drinks, vehicles cruising in background lanes, and supporting crowds/diners/waiters acting on staggered, non-synchronized cycles.
- **Furniture & camera discipline:** Size tables, chairs, and counters accurately so furniture never intersects or hides character expressions. Keep recognizable environment details visible even in close-ups. Avoid modern objects in historical eras. Honor explicit user overrides (e.g., disabling vignette).
- **Office or home** (`?viewer=1[&set=home]`): walls, floor, windows with sun shafts and a floor patch, a ceiling and lights. Furniture comes from Kenney and KayKit (CC0) through `put(kit, name, x, z, ry, {k, y})`. One scale per kit keeps proportions. Props use real PBR materials with no ink, so the world reads as lit 3D and only the people are flat.
- **Lighting** defaults: use `applyEnvironmentLighting` from `/styx/environment.mjs` (`daylight`, `golden-dream`, `grand-interior`, `station-hall`) for outdoor/historical worlds, or the Office Click indoor look (`exposure 0.42, saturation 1.2, contrast 1.22, warm 0.07`, warm sun `#ffd29a`, cool hemisphere fill).
- **Outdoor rail world** (`world.js`): track, telegraph poles, a day or dusk sky, a train. `?chase=1` adds a desert recolour, mesas, saguaros, a steam train and galloping horses (test only).
- Keep complex contacts readable with a simple native grip and a clear support pose. Keep hero acting to 2–4 leads while background NPCs enrich the setting.

## 4. Shots
Write each shot as `shot(t0, (t) => { …pose people…; look(camPos, target, fov); })`.
- Before building, make a compact beat list with the timestamp or spoken cue, the visible action and reaction, the framing or camera move, and any caption or sound cue. Use it to check that every major beat reads in the picture and that the intended props and poses are feasible with the local rigs.
- Keep the subject and focal point readable at phone size. Let one camera move cover several beats when they share a location. Ease to a slow drift for a reaction or caption and carry visible motion through the beat with an eyeline change, weight shift, prop movement, or environmental motion.
- Plan the on-screen action through each transition. Reposition the camera in 3D with a gradual pan, dolly, or orbit and keep a recognizable subject anchored in frame. Carry its pose and screen direction across the handoff. When set dressing changes, use a brief matched-camera blend or let a real foreground object cover the change. Keep page flips and graphic wipes out of the default workflow. Animate on a shared episode clock so poses, camera speed and effects carry through each edit.
- Use a few story-relevant props to establish place and scale. Preview the hook in motion and check a representative frame per lighting setup before rendering the whole short.
- Coworkers react with `face(c, 'wide')`, a head turn (`yawTo`) and "!" bubbles.
- People stand at standing desks: chairs are hidden in skits.
- Long pieces such as a tie lean with the belly.

### Director's shot plan (used in the skit)
The Office Click demo uses these moves:
1. **Establish:** crane down from a high corner, 24–28 mm. Show where everyone sits.
2. **Hero:** low angle, 38 mm, slow push-in, shallow DOF.
3. **OTS insert:** shoulder in the foreground, the screen sharp, the cursor creeping.
4. **ECU + snap-zoom** on the action (mitten clicks the mouse).
5. **Whip pan** between reactions: hold, a 0.28 s whip with a slight roll, hold.
6. **Dolly-zoom** (vertigo) with a dutch tilt on the "oh no". The camera pulls back while the fov narrows so the face stays the same size.

Set DOF per shot with `post.bokeh.uniforms.focus/aperture`. Check stills at the start, middle and end of each move.

## 5. Voice, captions, render

- Use supplied narration or record it locally if available. Use the optional ElevenLabs tool `tools/tts.mjs` only when credentials are configured and its voice and language suit the brief. `tools/fit.py` takes `voice_raw.mp3` and `timing_raw.json` from the working directory. Pass the actual target duration and review the resulting speech and timing.
- If voice is optional and unavailable, use timed text with the action and deliver a caption-led cut. If voice is required, keep the caption-led cut as a preview and label the missing narration. Time spoken words from the actual take. For a silent cut, time text to readable visual beats.
- **Captions / subtitles are configurable:** When requested, use one caption layer (rendered in-scene via `drawCaption` with optional `fixedBottom: true`, or composited via `tools/captions.py`), keeping text phone-safe and clear of faces and UI. When the brief specifies **no subtitles / no captions**, leave `tracks.captions: []` and render zero text overlays.
- **Audio & SFX modes are configurable:** Run `engine/production/audio.py` with `--no-music` (omit music), `--minimal-sfx` (strip repetitive ambience, crowd chatter, applause, and footstep clutter while keeping meaningful story cues), `--no-sfx` (voiceover only), or `--hard-cut-frame <N>` (clean digital silence after a dramatic cliffhanger cut). Equivalent settings can also live under `plan.audio` (`music`, `sfx`, `sfxMode`, `hardCutFrame`).
- Run `engine/production/render-production.cjs` for a planned episode. Keep one Chrome render job active at a time. Pass `--prune-cache` on final export to clean stale `.frame-cache` folders automatically. For a standard Shorts export, use 1080 × 1920 at 30 fps unless the brief calls for different settings. Use the original `render.cjs` command with timestamps to sample individual stills.

On Windows, follow the project README's PowerShell render command. Use `engine/render.cjs` for stills and video so its headless Chrome launch requests the high-performance GPU for WebGL. On this laptop, that selects the NVIDIA RTX 3050. FFmpeg encodes the resulting frames on the CPU with `libx264`.

## 6. QA checklist
- [ ] Check stills at each key beat and immediately around important cuts. Include a full-body view when contact or scale matters.
- [ ] Play across every edit, then step through roughly a quarter second on either side. Check for repeated frames, stopped poses, abrupt speed changes, wrong screen direction, and effects that pop in or vanish. Scan the encoded export for freezes as well as checking the movement by eye.
- [ ] Watch the rough cut muted for story clarity. If it has audio, listen for sync, level and clean edits. Verify that focus, lighting, motion and framing hold through transitions and the ending or loop.
- [ ] Heads are the same size and the outline is visible at the farthest shot.
- [ ] Nothing floats: buttons, ties, pockets and hats seen from the side.
- [ ] No hat clips through a head. Mittens sit on the wrists.
- [ ] Frame luma is about 100–130. The heads are the brightest thing in frame.
- [ ] Captions never cover screen UI or faces.
- [ ] Each important line or caption has a visible story beat. Captions appear when viewers need the information.
- [ ] Play the final MP4 and use `ffprobe` to confirm dimensions, frame rate, duration and expected audio streams. Treat missing frames, wrong timing, unreadable captions and unintended clipping or intersections as defects. Record any unresolved issue with its timestamp.

## Workflow references

Adapted planning and QA ideas from [NurMohammadDuari's V1.1](https://github.com/NurMohammadDuari/ricksclips-animation-skill/tree/d90c1b952320f0fe94e3bbe78fccb5d0028dbf51) (CC BY 4.0) and [dunghieu2510's V1.2](https://github.com/dunghieu2510/RicksClips_Animation_Skill_V1.2/tree/9ea2e15ae4e14ca40e117c58993f3ac49e1127d1) (MIT) for this project's renderer. Their automated checks target their own plans, scene metadata and reference footage. Use the local checklist for this engine.

The longer camera moves draw on a [third-party camera study of Ricks Clips shorts](https://github.com/NurMohammadDuari/ricksclips-animation-skill/blob/d90c1b952320f0fe94e3bbe78fccb5d0028dbf51/RicksClips_Skill_V1.1/CB_RULES.md). For motion matches and overlapping sound, see [Adobe’s guide to match cuts](https://www.adobe.com/creativecloud/video/discover/match-cut.html).
