const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { parseArgs } = require('node:util');
const { spawnSync } = require('node:child_process');
const { frameSelection, dimensions } = require('./render-utils.cjs');
const { run, inspectMedia } = require('./qa.cjs');
const { engine, mount, outsideRepository, productionHome, fileWithin } = require('./workspace.cjs');

const excluded = new Set(['out', 'renders', 'node_modules', '.git', '.frame-cache']);

function hashSources(hash, directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory() && !excluded.has(entry.name)) hashSources(hash, filename);
    if (entry.isFile()) hash.update(JSON.stringify(path.relative(engine, filename))).update(fs.readFileSync(filename));
  }
}

function hardware() {
  const nvidia = spawnSync('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader'], { encoding: 'utf8' });
  const ffmpeg = run('ffmpeg', ['-hide_banner', '-hwaccels']).stdout.trim().split(/\r?\n/).slice(1).filter(Boolean);
  const cpu = os.cpus();
  console.log(JSON.stringify({
    cpu: cpu[0]?.model, logicalCores: cpu.length, memoryGiB: +(os.totalmem() / 2 ** 30).toFixed(1),
    nvidiaGpuAndVram: nvidia.status === 0 ? nvidia.stdout.trim() : null,
    ffmpegAcceleration: ffmpeg, renderer: 'Chrome WebGL', encoder: 'libx264',
  }, null, 2));
}

function pruneCaches(cacheRoot, keep = 4) {
  if (!fs.existsSync(cacheRoot)) return 0;
  const dirs = fs.readdirSync(cacheRoot, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => {
      const full = path.join(cacheRoot, entry.name);
      return { full, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
  let removed = 0;
  for (const stale of dirs.slice(Math.max(0, keep))) {
    fs.rmSync(stale.full, { recursive: true, force: true });
    removed++;
  }
  return removed;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      preview: { type: 'boolean' }, quality: { type: 'string' },
      shots: { type: 'string' }, audio: { type: 'string' }, hardware: { type: 'boolean' }, validate: { type: 'boolean' },
      'prune-cache': { type: 'boolean' }, 'keep-caches': { type: 'string' },
    },
  });
  if (values.hardware) return hardware();
  if (values['prune-cache'] && !positionals.length) {
    const keep = values['keep-caches'] !== undefined ? Number(values['keep-caches']) : 2;
    const removed = pruneCaches(outsideRepository(path.join(productionHome(), '.frame-cache')), Number.isFinite(keep) ? keep : 2);
    console.log(`Pruned ${removed} outdated frame cache(s)`);
    return;
  }
  const [planFile, output] = positionals.map(value => outsideRepository(value));
  if (!planFile || (!output && !values.validate) || positionals.length > 2) {
    throw new Error('Usage: node production/render-production.cjs plan.json output.mp4 [--preview] [--quality draft|standard|master] [--shots id,id] [--audio mix.wav]');
  }
  const source = fs.readFileSync(planFile, 'utf8').replace(/^\uFEFF/, '');
  const plan = JSON.parse(source);
  const { validateProduction } = await import('./timeline.mjs');
  const validation = validateProduction(plan);
  for (const diagnostic of validation.warnings) console.warn(`${diagnostic.path}: ${diagnostic.message}`);
  if (!validation.ok) throw new Error(validation.errors.map(error => `${error.path}: ${error.message}`).join('\n'));
  const episode = path.dirname(planFile);
  const page = fileWithin(episode, plan.page);
  if (!page || !page.endsWith('.html')) throw new Error('Production page must exist next to the episode plan or in one of its subdirectories');
  for (const assets of Object.values(plan.assets || {})) {
    for (const asset of Array.isArray(assets) ? assets : []) {
      if (!asset?.path) continue;
      if (!fileWithin(episode, asset.path) && !fileWithin(engine, asset.path)) throw new Error('Missing or invalid declared asset ' + asset.path);
    }
  }
  if (plan.cinematic?.landscape !== undefined && !['natural', 'procedural'].includes(plan.cinematic.landscape)) {
    throw new Error('Expected natural or procedural landscape');
  }
  if (values.validate) {
    console.log(`Validated ${validation.totalFrames} frames`);
    return;
  }
  if (path.extname(output).toLowerCase() !== '.mp4') throw new Error('Output must have an .mp4 extension');
  const audio = values.audio ? path.resolve(values.audio) : plan.narration?.mixPath && path.resolve(path.dirname(planFile), plan.narration.mixPath);
  if (audio && !fs.existsSync(audio)) throw new Error('Audio master not found: ' + audio);
  if (!audio && !values.preview && (plan.narration?.text || plan.narration?.required)) throw new Error('Narrated production requires --audio or narration.mixPath');
  const quality = values.quality || (values.preview ? 'draft' : 'standard');
  const crf = { draft: '24', standard: '18', master: '15' }[quality];
  if (!crf) throw new Error('Unknown encoding quality ' + quality);
  const [width, height] = dimensions(plan.width, plan.height, values.preview);
  const selected = frameSelection(plan.shots, values.shots?.split(',').map(id => id.trim()).filter(Boolean) || []);
  if (plan.cinematic?.landscape === 'natural') {
    const { prepareLandscape } = await import('./landscape-assets.mjs');
    await prepareLandscape(plan, episode);
  }
  const hash = createHash('sha256').update(source).update(JSON.stringify([width, height, process.env.CHROME, process.env.LOOK, process.env.STYLE, process.env.XQ]));
  hashSources(hash, engine);
  hashSources(hash, episode);
  const directory = outsideRepository(path.join(productionHome(), '.frame-cache', hash.digest('hex').slice(0, 24)));
  const { totalFrames } = validation;
  const pattern = path.join(directory, 'frame-%06d.jpg');
  const complete = () => Array.from({ length: totalFrames }, (_, index) => index).every(index =>
    fs.existsSync(path.join(directory, `frame-${String(index).padStart(6, '0')}.jpg`)));
  if (selected.length || !complete()) {
    run(process.execPath, [path.join(engine, 'render.cjs'), 'production.mp4', String(width), String(height), String(plan.fps)], {
      cwd: engine,
      env: { ...process.env, PAGE: mount + '/' + path.relative(episode, page).split(path.sep).map(encodeURIComponent).join('/'), EPISODE_ROOT: episode,
        FRAME_CACHE: directory, FRAME_TOTAL: String(totalFrames), FRAME_RANGES: JSON.stringify(selected) },
      stdio: 'inherit',
    });
  } else console.log('Reusing ' + totalFrames + ' cached frames');
  if (!complete()) {
    console.log('Selected shots captured. Run without --shots to fill the remaining ranges and export.');
    return;
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const temporary = output + '.' + process.pid + '.tmp.mp4';
  try {
    const inputs = ['-framerate', String(plan.fps), '-start_number', '0', '-i', pattern];
    if (audio) inputs.push('-i', audio);
    const mapping = audio ? ['-map', '1:a:0', '-af', 'apad', '-c:a', 'aac', '-b:a', '192k'] : [];
    run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-map', '0:v:0', ...mapping,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', crf,
      '-frames:v', String(totalFrames), '-t', String(plan.duration), '-movflags', '+faststart', temporary]);
    const report = inspectMedia(temporary, plan, { preview: values.preview, audioExpected: Boolean(audio) });
    if (!report.ok) throw new Error(report.errors.join('\n'));
    fs.renameSync(temporary, output);
    fs.writeFileSync(output + '.qa.json', JSON.stringify(report, null, 2) + '\n');
    const samples = plan.shots.map(shot => `eq(n,${Math.floor((shot.start + shot.end - 1) / 2)})`).join('+');
    const columns = Math.min(5, plan.shots.length), rows = Math.ceil(plan.shots.length / columns);
    run('ffmpeg', ['-v', 'error', '-y', '-i', output, '-vf',
      `select='${samples}',scale=160:240:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=160:240:(ow-iw)/2:(oh-ih)/2,tile=${columns}x${rows}`,
      '-frames:v', '1', output + '.shots.jpg']);
    console.log(`${output} · ${report.decodedFrames} frames · ${report.duration}s`);
    for (const warning of report.warnings) console.warn(warning);
    if (values['prune-cache']) {
      const keep = values['keep-caches'] !== undefined ? Number(values['keep-caches']) : 2;
      const removed = pruneCaches(outsideRepository(path.join(productionHome(), '.frame-cache')), Number.isFinite(keep) ? keep : 2);
      if (removed) console.log(`Pruned ${removed} outdated frame cache(s)`);
    }
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
