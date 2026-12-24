import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import workspace from './workspace.cjs';
import { SKY, GRASS, FERN, landscapeAssets } from './landscape-spec.mjs';

const run = promisify(execFile);
const catalog = JSON.parse(fs.readFileSync(new URL('./landscape-lock.json', import.meta.url), 'utf8'));
export function credits(plan) {
  return landscapeAssets(plan).map((id) => {
    const { name, author } = catalog[id];
    const type = id === SKY ? 'HDRI' : [GRASS, FERN].includes(id) ? 'model' : 'texture';
    return {
      id: 'polyhaven-' + id,
      name,
      type,
      source: 'Poly Haven',
      license: 'CC0',
      author,
      url: 'https://polyhaven.com/a/' + id,
      usage: 'Cinematic landscape',
    };
  });
}
function valid(file, spec) {
  return (
    fs.existsSync(file) &&
    fs.statSync(file).size === spec.size &&
    createHash('sha256').update(fs.readFileSync(file)).digest('hex') === spec.sha256
  );
}
async function retrieve(url, file) {
  await run('curl', [
    '--disable',
    '--fail',
    '--silent',
    '--show-error',
    '--location',
    '--proto',
    '=https',
    '--retry',
    '2',
    '--max-time',
    '100',
    '--user-agent',
    'Cinematic-Stickman-Engine/1.0',
    '--output',
    file,
    url,
  ]);
}

// Only fetch the audited catalog. A plan can select a preset, never a remote URL.
export async function prepareLandscape(plan, directory, download = retrieve) {
  const ids = landscapeAssets(plan);
  if (!ids.length) return;
  const root = workspace.outsideRepository(directory);
  const jobs = ids.flatMap((id) =>
    Object.entries(catalog[id].files).map(([name, entry]) => ({ name: id + '/' + name, entry })),
  );
  async function worker() {
    while (jobs.length) {
      const { name, entry } = jobs.shift();
      const file = path.join(root, 'landscape', name);
      if (workspace.outsideRepository(file) !== file) throw Error('Unsafe asset path ' + name);
      if (valid(file, entry)) continue;
      if (fs.existsSync(file))
        throw Error(
          'Unexpected content in ' + file + '. Move this file aside to fetch the verified original.',
        );
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temp = fs.mkdtempSync(path.join(path.dirname(file), '.fetch-'));
      const part = path.join(temp, 'download');
      try {
        await download(entry.url, part);
        if (!valid(part, entry)) throw Error('File size or SHA-256 mismatch');
        fs.copyFileSync(part, file, fs.constants.COPYFILE_EXCL);
      } catch (error) {
        throw Error(
          'Could not prepare ' +
            name +
            ': ' +
            error.message +
            '\nRetry to resume or use cinematic.landscape = "procedural" for an offline render.',
        );
      } finally {
        fs.rmSync(temp, { force: true, recursive: true });
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log('Verified ' + ids.length + ' CC0 landscape assets for ' + plan.shots[0].environment);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = workspace.outsideRepository(process.argv[2]);
  await prepareLandscape(
    JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')),
    path.dirname(file),
  );
}
