# Cinematic stickman shorts

## Interactive workflow

For an original short, offer five distinct topics and wait for the user to choose one. Skip this step when a topic was supplied. Write a narration-ready script in the requested language. Stop for the user's voice-over unless they already supplied a recording. Do not substitute a synthetic narrator. Keep these gates for a real production. The silent example below is a technical test.

After the recording arrives, measure its duration and align the actual spoken words locally. Use existing timestamps if provided. The engine accepts word timing data and does not transcribe raw audio. Have the coding agent translate the narration into visual beats and write the JSON automatically. Keep the voice, script, timing data and output outside the repository. Check factual claims, use original scenes, and preserve the illustrated Styx silhouette against dimensional scenery. Render a preview, inspect contacts and captions, correct problems, then export and verify the MP4.

## First render

Use Node 22 or 24, Python 3, curl, Chrome or Chromium with WebGL2 and FFmpeg with ffprobe. Set CHROME if the executable is in a custom location. Start in the repository root. The following commands work in PowerShell.

```powershell
$e = ".claude/skills/claude-3d-animated-shorts/engine"
npm.cmd ci --prefix $e --ignore-scripts
node "$e/styx/setup.cjs"
$ep = node "$e/production/new-episode.cjs" orchard-test --cinematic
node "$e/production/render-production.cjs" "$ep/scene/plan.json" --validate
node "$e/production/assets-manifest.cjs" "$ep/assets-manifest.json"
node "$e/production/render-production.cjs" "$ep/scene/plan.json" "$ep/renders/orchard.mp4" --preview
```

On macOS and Linux use the same node commands with shell variables.

```sh
e=.claude/skills/claude-3d-animated-shorts/engine
npm ci --prefix "$e" --ignore-scripts
node "$e/styx/setup.cjs"
ep=$(node "$e/production/new-episode.cjs" orchard-test --cinematic)
node "$e/production/render-production.cjs" "$ep/scene/plan.json" --validate
node "$e/production/assets-manifest.cjs" "$ep/assets-manifest.json"
node "$e/production/render-production.cjs" "$ep/scene/plan.json" "$ep/renders/orchard.mp4" --preview
node --test "$e"/production/*.test.* "$e"/styx/*.test.*
```

Each episode name must be fresh. Existing folders are protected. The silent demo is 12 seconds at 30 fps. Omitting the flag uses the upstream starter.

## Recurring cast

New episodes open with **Mang Juan** as the lead. His woven salakot, silver side hair, expressive gray eyebrows, mustache, smile lines and slight forward lean in profile carry across scenes. His blue work shirt has a sprout pocket and a red neckerchief. **Mang Carding** wears a red sprout cap, striped shirt and checked shoulder towel. **Aling Rosa** has a high bun, flower, cat-eye frames and green apron.

To change the cast, put `"lead": "rosa"` or `"lead": "carding"` at the top level of a timed story. The keys for either `lead` or `support` are `juan`, `carding`, `rosa` and `auto`. Use `auto` for a seeded appearance. Carding is the default supporting actor unless he leads, in which case Juan supports.

The cinematic starter shows one lead. The two-person starter and custom scenes can use both roles. To stage a second actor, register the support design from `scene/cast.json` with `defineStyxCharacter(support.id, support)`, create the actor, then place and animate it in the episode. Each portrait includes front, side and back artwork. All three residents have earless silhouettes. Hair, hats and accessories are drawn into each head and stay fixed during gestures. Only the eyes, brows and mouth animate within the portrait. The head follows whole-body movement and facing changes without independent nodding or tilting.

Previous cast files keep their designs. To recast an existing episode, back up its cast file and copy the desired role from a newly generated cast, preserving the old role ID. To recolor a resident for one story, edit that role's `look` colors in its cast file. Keep the `portrait` field with its matching design.

## Landscape setup

New `--cinematic` stories default to `"landscape": "natural"`. The character keeps its illustrated outline. The environment uses a daylight HDR sky, indirect light, atmospheric haze, shadowed geometry and physically based materials. The camera follows the same timed shot instructions in either landscape mode.

- **Farm and forest** combine scanned ground and bark with a sloped trail, animated grass, ferns, stones, flowers and ridgelines. Rain darkens the trail and creates ripples. The farm adds papayas, lobed leaves and a textured soil cutaway.
- **Beach** adds sand, palms, moving waves and foam. **Village and city** use repeated, procedurally built facades with brick, glazing, trim and either tiled roofs or asphalt. **School, house and hospital** retain simple furnishings with wood surfaces. These are starter locations. The orchard has the most detail.
- The engine builds trees, fruit, buildings and terrain from geometry. It downloads the grass and fern models, surface maps and sky from [Poly Haven](https://polyhaven.com/license). The asset manifest records the authors, CC0 licenses and source pages. A custom GLB uses the sky alone from this catalog.

The first render of each natural episode calls curl over HTTPS to download only the files for its setting from `dl.polyhaven.org`. The orchard uses seven assets, about 20 MB. The engine checks file sizes and SHA-256 hashes against `production/landscape-lock.json`. Verified files remain in the episode's `scene/landscape` directory outside Git. Keep that directory to render the same episode offline. To prepare files ahead of capture, run this after creating the episode.

```sh
node "$e/production/landscape-assets.mjs" "$ep/scene/plan.json"
```

If a transfer fails, rerun the command. If a cached file fails validation, move it aside and retry. The renderer preserves unexpected files and stops with the file name. Plan validation alone skips downloads.

For a lighter first render without asset downloads, set `"landscape": "procedural"` in the story before creating the episode. The `fast` switch only changes postprocessing. Older plans without `cinematic.landscape` retain their previous scenery. To upgrade an old story and create a matching source manifest, run the episode creator with a fresh name and the same timed story. For a manually maintained plan set `cinematic.landscape` to `"natural"` and add the entries returned by `credits(plan)` in `production/landscape-assets.mjs` to your existing asset manifest.

## Timed story input

This small example uses illustrative timestamps in seconds. Replace the example with measurements from the actual take. Beat ends are cumulative. The final end sets the runtime. The planner rounds to frames. Use the complete word list for subtitles.

```json
{
  "title": "The orchard",
  "environment": "farm",
  "seed": 37,
  "beats": [
    {"end": 1.5, "text": "Look up.", "action": "tall"},
    {"end": 3.5, "text": "Climb carefully.", "action": "climb", "intensity": 0.55},
    {"end": 5, "text": "Pick one.", "action": "pick"}
  ],
  "words": [
    {"text": "Look", "start": 0.1, "end": 0.5},
    {"text": "up.", "start": 0.6, "end": 1.2},
    {"text": "Climb", "start": 1.6, "end": 2.1},
    {"text": "carefully.", "start": 2.2, "end": 3.2},
    {"text": "Pick", "start": 3.6, "end": 4.1},
    {"text": "one.", "start": 4.2, "end": 4.8}
  ]
}
```

Save the specification outside the checkout, for example in your home directory. Supply the corresponding audio master at its actual location.

```powershell
$ep = node "$e/production/new-episode.cjs" my-film --cinematic "$HOME/story.json"
$plan = "$ep/scene/plan.json"
$voice = "$HOME/narration.wav"
node "$e/production/render-production.cjs" $plan --validate
node "$e/production/assets-manifest.cjs" "$ep/assets-manifest.json"
node "$e/production/render-production.cjs" $plan "$ep/renders/preview.mp4" --preview --audio $voice
# After reviewing the preview, shot sheet and diagnostics
node "$e/production/render-production.cjs" $plan "$ep/renders/final.mp4" --audio $voice --prune-cache
ffprobe -v error -show_streams "$ep/renders/final.mp4"
```

## Controls and limitations

- One lead and one setting per generated starter. Choose farm, forest, village, beach, house, city, school or hospital. For custom work, supply a licensed set via `"setPath":"sets/location.glb"`, place it under the new episode's scene folder and record the source in its manifest. Mark obstructing meshes with the GLTF extra `cameraBlocker: true`. Position the stage at the origin, floor at y=0 and camera toward positive Z looking back at the action. Adapt unusual staging in the episode.
- Supported actions include walk, run, speak, hold, shock, detail, reveal, tall, climb, pick, fall, split, bend, roots, rain and grow. The last group is designed around the orchard. A fall tips the ladder. A root shot uses a dedicated soil section. The fruit and limbs are choreographed, with a planar two-link solve and reach diagnostics. These are scripted demonstrations. Arbitrary mechanisms, new objects and continuous physical interactions require scene work.
- Omit action or environment for simple English and Filipino keyword hints. Review each choice. Hints can mistake a metaphor for a physical action. Specify explicit actions for other languages. An unmatched location defaults to a farm. A generic speaking beat uses mouth movement only during timed words.
- Optional controls include fps, width, height, seed, captions, strict and fast. Set captions to false to suppress on-screen text. The fast option bypasses the premium postprocessing pass for drafts. Re-enable it for the final by setting fast to false in plan.cinematic.
- Override a beat with movement from production/camera.mjs, intensity from 0 to 1 and view containing fov in degrees, yaw and pitch in radians and fill from 0 to 1. Camera offsets follow the subject. Clearance checks apply to registered blockers. Review close foliage separately.
- The scene exports window.frameQA on each render and logs the first warning of each type per shot. Set strict to true to fail capture on missed contacts, unsafe anchors or obstruction warnings. Media QA and the contact sheet are saved alongside the MP4. Inspect the preview in motion for continuity, shadows, cuts, foot sliding and lip sync. Set CHECK_STYX_SEEK=1 to compare a frame before and after seeking.
- For a new composition use the generated scene as a starting point. Copy the scene adapter to the episode and change shared imports to /styx/, /production/ and /post.js before customizing it. Use seconds from the voice track and compute poses from absolute time so retries are reproducible.
