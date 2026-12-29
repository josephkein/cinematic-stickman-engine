import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Group, Mesh } from 'three';
import { mountPortrait } from './portrait.mjs';
import { registerCharacter } from './cast-registry.mjs';
import { storyCast, createEpisodeCast } from './episode-cast.cjs';
import { resident } from './village-cast.cjs';

test('Juan and Carding keep their identities across episodes with independent local styles', () => {
  const a = storyCast('piloto'),
    b = storyCast('2nd-season');
  assert.equal(a.lead.name, 'Mang Juan');
  assert.equal(a.support.name, 'Mang Carding');
  assert.deepEqual(a.lead.look, b.lead.look);
  assert.notEqual(a.lead.id, b.lead.id);
  assert.match(b.lead.id, /^[a-z][a-z0-9-]*$/);
  a.lead.look.main = '#000000';
  assert.notEqual(a.lead.look.main, b.lead.look.main);
  assert.deepEqual(storyCast('classic', { lead: 'auto', support: 'auto' }), createEpisodeCast('classic'));
});

test('every drawing registers on an independent rig without changing its base', () => {
  for (const key of ['juan', 'carding', 'rosa']) {
    const part = resident(key, 'sample-' + key);
    const looks = { [part.base]: { hat: 'cap' } },
      shapes = { [part.base]: { w: 1 } };
    part.look.hat = 'cap'; // Never add a second hat over the painted one.
    const id = registerCharacter(looks, shapes, part.id, part);
    assert.equal(looks[id].portrait, key);
    assert.equal(looks[id].hat, null);
    assert.equal(looks[id].bigArms, false);
    assert.deepEqual(looks[part.base], { hat: 'cap' });
    assert.throws(
      () => registerCharacter(looks, shapes, 'typo', { ...part, portrait: 'other' }),
      /Unknown cast portrait/,
    );
  }
  assert.equal(storyCast('market', { lead: 'carding' }).support.portrait, 'juan');
});

test('episode creator writes defaults and selected cast, rejects typos before creating folders', (t) => {
  const home = mkdtempSync(path.join(tmpdir(), 'village-cast-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const tool = fileURLToPath(new URL('../production/new-episode.cjs', import.meta.url));
  function make(slug, options) {
    const file = path.join(home, 'input.json');
    const args = [tool, slug];
    if (options) {
      writeFileSync(
        file,
        JSON.stringify({ environment: 'farm', beats: [{ action: 'walk', end: 1 }], ...options }),
      );
      args.push('--cinematic', file);
    }
    const r = spawnSync(process.execPath, args, {
      encoding: 'utf8',
      env: { ...process.env, STICKMAN_PRODUCTIONS_DIR: home },
    });
    if (r.status !== 0) throw Error(r.stderr);
    return JSON.parse(readFileSync(path.join(home, slug, 'scene', 'cast.json'), 'utf8'));
  }
  assert.equal(make('ordinary').lead.portrait, 'juan');
  assert.equal(make('orchard', {}).lead.portrait, 'juan');
  const selected = make('harvest', { lead: 'rosa', support: 'juan' });
  assert.equal(selected.lead.portrait, 'rosa');
  assert.equal(selected.support.portrait, 'juan');
  assert.throws(() => make('broken', { lead: 'typo' }), /Choose juan/);
  assert.ok(!existsSync(path.join(home, 'broken')));
});

test('portrait ignores body sway and gaze shifts while keeping expression and actor motion', () => {
  function render(view, dir, sway) {
    const root = new Group(), neck = new Group(), head = new Group(), skull = new Mesh();
    root.add(neck);
    neck.add(head);
    head.add(skull);
    neck.position.set(sway, 0.49 + sway, 0.01);
    neck.rotation.z = sway;
    head.position.y = 0.205;
    const face = new Group(), eyes = new Mesh(), brows = new Mesh(), mouth = new Mesh(), details = new Mesh();
    if (view !== 'back') {
      head.add(face);
      face.add(eyes, brows, mouth, details);
      face.position.set(sway, sway, 0.002);
      face.scale.x = 1 - sway;
      eyes.position.x = brows.position.x = mouth.position.x = sway;
      brows.position.y = sway;
    }
    mountPortrait(root, head, { view, dir, S: 1.2 }, 0.885, view === 'side' ? 0.065 : 0);
    root.updateMatrixWorld(true);
    assert.equal(head.parent, root);
    assert.equal(head.scale.x, dir * 1.2);
    assert.equal(eyes.position.x, view === 'back' ? 0 : sway);
    assert.equal(brows.position.y, view === 'back' ? 0 : sway);
    assert.equal(brows.position.x, 0);
    assert.equal(mouth.position.x, view === 'side' ? 0.012 : 0);
    const locked = [skull.matrixWorld.clone(), details.matrixWorld.clone()];
    root.position.x = 2;
    root.updateMatrixWorld(true);
    assert.equal(skull.matrixWorld.elements[12], locked[0].elements[12] + 2);
    return locked;
  }
  for (const view of ['front', 'side', 'back']) {
    for (const dir of [-1, 1]) assert.deepEqual(render(view, dir, -0.1), render(view, dir, 0.15));
  }
});
