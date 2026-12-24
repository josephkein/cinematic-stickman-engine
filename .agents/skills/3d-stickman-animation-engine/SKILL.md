---
name: 3d-stickman-animation-engine
description: Create, revise, preview, and render local 3D animated shorts with physically lit Styx characters, real licensed 3D architectural environments, dynamic shadows, continuous camera moves, configurable audio/captions, and automated QA.
---

# 3D Stickman Animation Engine

For cinematic shorts follow the repository's [cinematic guide](../../../CINEMATIC.md). Offer five original topics, wait for a choice, draft the script and wait for the user's recording. Skip steps already satisfied. Use measured narration timings to prepare the story input for `new-episode.cjs <name> --cinematic <story.json>`. Review and customize staging before export. The procedural preset is self-contained. Apply the asset standards for any external models or textures. Technical test renders can use the silent built-in example.

Work from the repository root. Follow the shared, platform-independent [Production Standards](../../../PRODUCTION_STANDARDS.md), the [full production skill](../../../.claude/skills/claude-3d-animated-shorts/SKILL.md), and the [production workflow](../../../.claude/skills/claude-3d-animated-shorts/references/production-workflow.md).

- For installation, upgrading, and the first render in Antigravity on Windows, follow [ANTIGRAVITY.md](../../../ANTIGRAVITY.md) and [README.md](../../../README.md).
- For a new short, create an external workspace with `node .claude/skills/claude-3d-animated-shorts/engine/production/new-episode.cjs <episode-name>`. Keep episode scenes, downloaded assets, narration, caches, and renders outside the Git checkout.
- Use browser research to acquire commercially usable CC0/CC-BY 3D models, HDRIs, and PBR textures, track them in `assets-manifest.json`, and validate/generate `ASSET_SOURCES.md` via `engine/production/assets-manifest.cjs`.
- Build genuine, non-overlapping 3D Blender sets (`loadStyxSet`, `loadStyxProp`) with physically lit, shadow-casting Styx characters (`litCharacters: true`, `applyHdriEnvironment`, `configureShadowLight`) and collision-free sitting (`seatStyxActor`).
- Respect configurable audio and subtitle requirements (`--no-music`, `--minimal-sfx`, `--no-sfx`, `--hard-cut-frame`, optional captions).
- Render a preview (`--preview`), visually inspect the `.shots.jpg` contact sheet and key frames, fix any glitches, export the final MP4 with `--prune-cache`, and verify via `ffprobe`.
