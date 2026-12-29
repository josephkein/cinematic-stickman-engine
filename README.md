# Cinematic Stickman Engine

A derivative of [12valor's engine](https://github.com/12valor/3d-stickman-animation-engine/tree/24ada8f9cbd23d0c3882da3f1ccc1987e8cecfbc). Original licenses and credits are retained.

**[Start with the cinematic guide](CINEMATIC.md)** for the orchard demo, timed narration, subtitles, camera direction, eight starter settings and QA. Ask a coding agent working in this checkout to “Start a cinematic stickman short and suggest five original topics.” The agent waits for your topic selection and voice-over.

New episodes star [Mang Juan, Mang Carding and Aling Rosa](CINEMATIC.md#recurring-cast) in selectable roles, with Mang Juan as the default lead.

New `--cinematic` episodes use the natural landscape preset. The first orchard render downloads about 20 MB with curl. See [landscape setup and offline mode](CINEMATIC.md#landscape-setup) for the asset list and options.

## Original engine capabilities

Create vertical (9:16) or custom-aspect 3D animated shorts with physically lit Styx characters, real licensed 3D architectural environments (Three.js + Blender GLB), continuous 3D camera movement, configurable sound design, and automated QA. Watch [Office Click](office-click.mp4), the included silent demo.

Works across **Claude Code**, **Antigravity**, **Codex**, **OpenCode**, and compatible AI coding agents via one shared production standard ([PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md)).

## Supported AI Coding Agents

| Agent | Auto-loaded Entry Point | Shared Standards |
| --- | --- | --- |
| **Claude Code** | `CLAUDE.md` & `.claude/skills/claude-3d-animated-shorts/SKILL.md` | [PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md) |
| **Antigravity** | `.agents/skills/3d-stickman-animation-engine/SKILL.md` & `.agents/skills.json` | [PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md) |
| **Codex / OpenCode / Open Agents** | `AGENTS.md` | [PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md) |

## What's New in the Engine

- **Physically Lit 3D Styx Characters:** `makeEpisodePost(..., { litCharacters: true })` upgrades Styx heads (spherical 3D normal curvature) and bodies/clothing/limbs (cylindrical 3D normal curvature) to shadow-casting and shadow-receiving PBR materials while preserving the pure white stickman face aesthetic. Legacy scenes remain backward compatible via `{ litCharacters: false }`.
- **HDRI & Calibrated Shadows:** Built-in `applyHdriEnvironment` and `configureShadowLight` in `/styx/lighting.mjs`, plus `loadStyxSet` and `loadStyxProp` in `/styx/set-model.mjs` and expanded MIME support (`.hdr`, `.gltf`, `.bin`, `.png`, `.jpg`, `.webp`, `.wasm`) in `render.cjs`.
- **Collision-Free Sitting & Prop Anchors:** `seatStyxActor` in `/styx/styx-motion.mjs` aligns seated hips to exact furniture heights with backrest clearance; left/right hand anchors now remain distinct across every act (including `proud`).
- **Asset Provenance & License Verification:** Every new episode includes `assets-manifest.json`; run `engine/production/assets-manifest.cjs` to verify commercial licensing (CC0/MIT/CC-BY with author attribution) and generate `ASSET_SOURCES.md`.
- **Configurable Audio & Subtitles:** `engine/production/audio.py` supports `--no-music`, `--minimal-sfx`, `--no-sfx`, and `--hard-cut-frame <N>` (or `plan.audio` config). Subtitles/captions are fully optional (`tracks.captions: []`, or `fixedBottom: true` when enabled).
- **Preview QA & Automatic Cache Pruning:** `render-production.cjs` outputs `.shots.jpg` contact sheets + `.qa.json` reports and supports `--prune-cache` to clean stale `.frame-cache` folders without touching episode assets.

## Download and set up with one prompt

Paste this into Codex, Antigravity, Claude Code, OpenCode, or another coding agent with terminal access on Windows.

```text
Download and set up the 3D Stickman Animation Engine in my Windows workspace. Run the steps yourself in PowerShell.

Check for Git, Node.js 22 with npm, Python 3, Google Chrome, and FFmpeg with ffprobe (and Blender if installed for custom 3D GLB sets). Use winget to install missing tools when available. If Chrome is in a custom location, set CHROME to its executable path.

Open the root of this cinematic engine checkout or clone the repository supplied with this prompt. If a checkout already exists, reuse it, preserve local changes, and update it only if it can be fast-forwarded safely.

From the checkout root, build Styx from the included animated-shorts-kit.zip:

$engine = '.claude/skills/claude-3d-animated-shorts/engine'
npm.cmd ci --prefix $engine --ignore-scripts
npm.cmd run styx:setup --prefix $engine -- ./animated-shorts-kit.zip

Create a fresh episode and render a silent preview:

$name = 'setup-smoke-' + (Get-Date -Format 'yyyyMMdd-HHmmssfff')
$episode = node "$engine/production/new-episode.cjs" $name
$video = Join-Path $episode 'renders/setup-smoke.mp4'
node "$engine/production/render-production.cjs" "$episode/scene/plan.json" $video --preview --prune-cache
ffprobe -v error -select_streams v:0 -show_entries 'stream=width,height,r_frame_rate,nb_frames:format=duration' -of compact $video

Check that the preview is 4 seconds at 432 × 768 with 120 frames at 30 fps. Report its full local path and the Capture GPU entry from the render log. Stop and diagnose any failed command before continuing. Ask me to step in only if a permission or setup issue requires my action.
```

## Updating an Existing Installation (Without Losing Projects)

Your episodes, narration files, downloaded 3D assets, and renders live **outside** this Git checkout (by default in `%USERPROFILE%\Stickman Productions`), so updating the engine will not delete or overwrite your projects.

From your existing `3d-stickman-animation-engine` folder in PowerShell:

```powershell
# 1. Pull the latest engine, skills, and multi-agent instructions
git pull --ff-only origin main

# 2. Refresh engine Node dependencies only if package-lock.json changed
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
npm.cmd ci --prefix $engine --ignore-scripts

# 3. Verify all unit tests pass
node --test "$engine/production/production.test.mjs" "$engine/production/acting.test.mjs" "$engine/production/assets.test.mjs" "$engine/production/render-utils.test.cjs" "$engine/production/workspace.test.cjs" "$engine/styx/styx-motion.test.mjs" "$engine/styx/cast-registry.test.mjs" "$engine/styx/effect-motion.test.mjs" "$engine/styx/environment.test.mjs"
```

If you have local uncommitted edits in the engine checkout, stash them first (`git stash push -m "local-edits"`) and reapply after pulling (`git stash pop`). Existing episodes continue working as before; opt out of lit Styx shaders per episode with `{ litCharacters: false }` in `makeEpisodePost` if you want legacy flat card shading.

## Available Commands

```powershell
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
$runner = "$engine/production/render-production.cjs"

# Create a new external episode workspace
$episode = node "$engine/production/new-episode.cjs" my-short

# Validate timeline & declared assets
node $runner "$episode/scene/plan.json" --validate

# Validate third-party 3D/audio asset licenses & generate ASSET_SOURCES.md
node "$engine/production/assets-manifest.cjs" "$episode/assets-manifest.json"

# Build stereo audio mix (configurable modes)
python "$engine/production/audio.py" "$episode/scene/plan.json" "$episode/mix.wav" --voice "$episode/narration.wav" --no-music --minimal-sfx

# Render preview animatic + contact sheet (.shots.jpg) + QA report (.qa.json)
node $runner "$episode/scene/plan.json" "$episode/renders/preview.mp4" --preview --audio "$episode/mix.wav"

# Render full 1080×1920 final MP4 and prune outdated frame caches
node $runner "$episode/scene/plan.json" "$episode/renders/final.mp4" --audio "$episode/mix.wav" --prune-cache

# Prune outdated frame caches manually (keeps 2 most recent by default)
node $runner --prune-cache --keep-caches 2
```

## Make your first short

Give your agent the topic, language, length, aspect ratio, and audio/caption preferences (e.g., narration-only, minimal SFX, no music, no subtitles). Attach any narration so it can time scenes, lip-sync, and Foley directly to your recording. Ask it to follow [PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md) and the [production workflow](.claude/skills/claude-3d-animated-shorts/references/production-workflow.md), review the preview contact sheet and key frames, and export the final MP4.

Episode files and renders go in `%USERPROFILE%\Stickman Productions` by default. Set `STICKMAN_PRODUCTIONS_DIR` to use another folder outside the checkout.

## System Requirements & Asset Licensing

- **Required:** Git, Node.js 22 (with npm), Python 3 (with `numpy`, `scipy`, `soundfile`, `Pillow`), Google Chrome (GPU-accelerated WebGL recommended), and FFmpeg with `ffprobe`.
- **Recommended for custom 3D sets:** Blender 4.x / 5.x (headless CLI `blender --background --python ...` exports self-contained GLB sets & props).
- **Asset Licensing Responsibility:** Use only properly licensed assets (such as CC0 from Poly Haven, Kenney, Quaternius, ambientCG, or CC-BY with required author attribution). Never bypass download paywalls or commit third-party assets or private recordings into this repository. Record every external asset in `<episode>/assets-manifest.json` and run `assets-manifest.cjs` before publishing.

See [PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md), [CHANGELOG.md](CHANGELOG.md), the [engine skill](.claude/skills/claude-3d-animated-shorts/SKILL.md), and [Antigravity setup notes](ANTIGRAVITY.md).

## Credits

Based on [thuann-vn/claude-3d-animated-shorts at `f5b4c4a`](https://github.com/thuann-vn/claude-3d-animated-shorts/commit/f5b4c4aebfc5eeb7acc51fac1f29bfef10389ff5). The workflow and audio tools draw on [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts). See the [MIT license](.claude/skills/claude-3d-animated-shorts/LICENSE) and [full asset and style credits](.claude/skills/claude-3d-animated-shorts/README.md#credits).
