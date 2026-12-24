# Claude Code Instructions — 3D Stickman Animation Engine

For cinematic shorts follow the repository's [cinematic guide](CINEMATIC.md). Offer five original topics, wait for a choice, draft the script and wait for the user's recording. Skip steps already satisfied. Use measured narration timings to prepare the story input for `new-episode.cjs <name> --cinematic <story.json>`. Review and customize staging before export. The procedural preset is self-contained. Apply the asset standards for any external models or textures. Technical test renders can use the silent built-in example.

Follow the shared engine standards in [PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md), the agent overview in [AGENTS.md](AGENTS.md), and the detailed skill workflow in [.claude/skills/claude-3d-animated-shorts/SKILL.md](.claude/skills/claude-3d-animated-shorts/SKILL.md).

Key defaults for every new production:
- Create an external episode workspace with `node .claude/skills/claude-3d-animated-shorts/engine/production/new-episode.cjs <episode-name>`.
- Research real architecture via browser, download licensed CC0/CC-BY 3D assets & HDRIs, verify them with `assets-manifest.cjs`, and assemble non-glitching 3D Blender GLB sets.
- Keep physically lit, shadow-responsive Styx characters enabled (`litCharacters: true`, `configureShadowLight`, `applyHdriEnvironment`) and use `seatStyxActor` + `placeStyxRoot` to prevent furniture/chair clipping.
- Honor user audio and caption preferences (`--no-music`, `--minimal-sfx`, `--no-sfx`, `--hard-cut-frame`, `tracks.captions: []`).
- Inspect the rendered preview and `.shots.jpg` contact sheet visually, fix all defects, export the final MP4 with `--prune-cache`, and verify with `ffprobe`.
