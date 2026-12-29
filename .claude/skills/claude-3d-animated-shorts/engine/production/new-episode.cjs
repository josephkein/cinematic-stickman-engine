const fs = require('node:fs');
const { storyCast } = require('../styx/episode-cast.cjs');
const path = require('node:path');
const { productionHome, outsideRepository } = require('./workspace.cjs');

async function create() {
  const [name, mode, file] = process.argv.slice(2);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name || ''))
    throw new Error('Usage: node production/new-episode.cjs episode-name');
  let plan, story;
  if (mode === '--cinematic') {
    const { directStory, orchardDemo } = await import('./cinematic.mjs');
    story = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : orchardDemo;
    plan = directStory(story);
  } else if (mode) throw Error('Expected --cinematic [story.json]');
  const cast = storyCast(name, story);
  const home = productionHome();
  const episode = outsideRepository(path.join(home, name));
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(episode);
  for (const directory of ['renders', 'assets']) fs.mkdirSync(path.join(episode, directory));
  const template = path.join(__dirname, '..', 'styx', 'template');
  fs.cpSync(template, path.join(episode, 'scene'), { recursive: true, force: false, errorOnExist: true });
  fs.writeFileSync(path.join(episode, 'scene', 'cast.json'), JSON.stringify(cast, null, 2) + '\n');
  if (plan) {
    fs.writeFileSync(path.join(episode, 'scene', 'plan.json'), JSON.stringify(plan, null, 2) + '\n');
    fs.writeFileSync(path.join(episode, 'scene', 'scene.mjs'), "import '/styx/cinematic-scene.mjs';\n");
  }
  const { credits } = await import('./landscape-assets.mjs');
  const manifest = { episode: name, assets: credits(plan) };
  fs.writeFileSync(path.join(episode, 'assets-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(episode);
}
create().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
