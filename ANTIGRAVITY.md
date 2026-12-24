# Set up 3D Stickman Animation Engine in Antigravity on Windows

## 1. Open the repository

Open your local engine checkout in Antigravity. Open the repository root so the project skill is available. If you need a fresh copy, use a GitHub account with access to the private repository.

```powershell
$source = Read-Host "Enter the URL of your cinematic engine repository"
git clone $source cinematic-stickman-engine
cd cinematic-stickman-engine
```

Antigravity discovers workspace skills from `.agents/skills/3d-stickman-animation-engine/SKILL.md` and `.agents/skills.json` (which also registers `.claude/skills/claude-3d-animated-shorts`), and follows the shared rules in [PRODUCTION_STANDARDS.md](PRODUCTION_STANDARDS.md) and [AGENTS.md](AGENTS.md). In the Antigravity App or CLI, you can invoke `/3d-stickman-animation-engine` or `/claude-3d-animated-shorts`. In the IDE, check the agent panel’s **Customizations** menu for the skills. [Antigravity skill documentation](https://antigravity.google/docs/skills/)

## 2. Install the local render dependencies

Use Git for Windows, Node.js with npm, Python 3, Chrome, and FFmpeg with `ffprobe` on PATH. Node.js 22 is the version used to verify this installation. From a PowerShell terminal at the repository root, check the commands.

```powershell
git --version
node --version
npm.cmd --version
python --version
ffmpeg -version
ffprobe -version
```

In **Git Bash** at the same root, install the npm dependencies and fetch the external rigs, fonts and props. Check the expected files first when reusing an existing setup.

```bash
skill='.claude/skills/claude-3d-animated-shorts'
npm ci --prefix "$skill/engine" --ignore-scripts
npm run styx:setup --prefix "$skill/engine"
PYTHON=python bash "$skill/scripts/fetch-assets.sh"
```

Styx setup uses the `animated-shorts-kit.zip` at the checkout root and needs Python 3 on PATH.

For production audio and caption utilities, install the Python packages with the same interpreter Antigravity will use.

```powershell
python -m pip install numpy scipy soundfile Pillow
```

## 3. Verify the silent starter render

In **PowerShell** at the repository root, set Chrome’s path for the terminal session. Replace it with the actual path if Chrome is installed elsewhere.

```powershell
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
$env:CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
Test-Path -LiteralPath $env:CHROME

node "$engine/production/render-production.cjs" --hardware
node --test "$engine/production/production.test.mjs" "$engine/production/acting.test.mjs" "$engine/production/assets.test.mjs" "$engine/production/render-utils.test.cjs" "$engine/production/workspace.test.cjs" "$engine/styx/styx-motion.test.mjs" "$engine/styx/cast-registry.test.mjs" "$engine/styx/effect-motion.test.mjs" "$engine/styx/environment.test.mjs"

$env:XQ = '&viewer=1&skit=1'
node "$engine/render.cjs" antigravity-smoke.mp4 270 480 12
Remove-Item Env:XQ
$productions = if ($env:STICKMAN_PRODUCTIONS_DIR) { $env:STICKMAN_PRODUCTIONS_DIR } else { Join-Path $env:USERPROFILE 'Stickman Productions' }
ffprobe -v error -select_streams v:0 -show_entries 'stream=width,height,r_frame_rate,nb_frames:format=duration' -of compact "$productions/starter/antigravity-smoke.mp4"
```

Expect a 10-second silent MP4 at 270 × 480 with 120 frames at 12 fps. Windows Chrome requests the high-performance GPU for WebGL. FFmpeg uses CPU encoding.

## 4. Start a production in Antigravity

For the first run, paste this into the agent chat.

> Use the 3D Stickman Animation Engine workspace skill. Check the existing dependencies and run the silent smoke test from ANTIGRAVITY.md. Report the output path and the ffprobe results.

Then ask for your short with its premise, language, duration, aspect ratio, and audio requirements. Use `node "$engine/production/new-episode.cjs" my-short` to create its workspace outside the engine repository. For an episode in progress, give Antigravity the external scene and plan paths. Attach any supplied narration or give its local path and ask the agent to use it as the timing master. Use the [production guide](.claude/skills/claude-3d-animated-shorts/references/production-workflow.md) for plan validation, preview, and final export.

ElevenLabs is optional. A supplied recording and the silent starter work without credentials. For generated narration, configure `ELEVENLABS_API_KEY` or save the key in `%USERPROFILE%\.config\elevenlabs\key` outside the repository.
