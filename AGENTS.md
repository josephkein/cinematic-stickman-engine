# 3D Stickman Animation Engine — Agent Instructions

For cinematic shorts follow the repository's [cinematic guide](CINEMATIC.md). Offer five original topics, wait for a choice, draft the script and wait for the user's recording. Skip steps already satisfied. Use measured narration timings to prepare the story input for `new-episode.cjs <name> --cinematic <story.json>`. Review and customize staging before export. The procedural preset is self-contained. Apply the asset standards for any external models or textures. Technical test renders can use the silent built-in example.

This repository works with **Codex**, **OpenCode**, **Antigravity**, **Claude Code**, and other AI coding agents.

## Mandatory Reading Before Any Production
1. Read [PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md) — shared, platform-independent rules for 3D asset sourcing, license tracking, physically lit Styx shaders, collision-free sitting, continuous camera work, configurable audio/subtitles, and preview visual QA.
2. Read [.claude/skills/claude-3d-animated-shorts/SKILL.md](.claude/skills/claude-3d-animated-shorts/SKILL.md) and [.claude/skills/claude-3d-animated-shorts/references/production-workflow.md](.claude/skills/claude-3d-animated-shorts/references/production-workflow.md) for the full Styx Three.js API and render commands.

## Workspace & Repository Boundary
- Always work from the repository root.
- Create every new episode outside the Git checkout using:
  ```powershell
  node .claude/skills/claude-3d-animated-shorts/engine/production/new-episode.cjs <episode-name>
  ```
- Keep episode scenes, downloaded 3D assets, narration, audio mixes, caches, and renders inside the external workspace (`%USERPROFILE%\Stickman Productions` or `STICKMAN_PRODUCTIONS_DIR`).
- Never commit private narration, client scripts, credentials, render caches, or unverified third-party assets into this Git repository.

## Core Commands
- Validate timeline: `node $engine/production/render-production.cjs "$episode/scene/plan.json" --validate`
- Verify licenses & generate attribution: `node $engine/production/assets-manifest.cjs "$episode/assets-manifest.json"`
- Mix audio (configurable): `python $engine/production/audio.py "$episode/scene/plan.json" "$episode/mix.wav" --voice "$episode/narration.wav" [--no-music] [--minimal-sfx] [--no-sfx] [--hard-cut-frame N]`
- Preview + contact sheet: `node $engine/production/render-production.cjs "$episode/scene/plan.json" "$episode/renders/preview.mp4" --preview --audio "$episode/mix.wav"`
- Final render + cache prune: `node $engine/production/render-production.cjs "$episode/scene/plan.json" "$episode/renders/final.mp4" --audio "$episode/mix.wav" --prune-cache`
- Unit tests: `node --test $engine/production/*.test.* $engine/styx/*.test.*`
