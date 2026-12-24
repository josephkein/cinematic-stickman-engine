import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as T from 'three';
import { credits, prepareLandscape } from './landscape-assets.mjs';
import { landscapeAssets, SKY, GRASS, FERN } from './landscape-spec.mjs';
import { directStory, environments, orchardDemo } from './cinematic.mjs';
import { validateAssetManifest } from './assets.mjs';
import { heightAt, bank } from '../styx/landscape.mjs';
import { createScenery } from '../styx/scenery.mjs';
import { compoundLeaf, papaya } from '../styx/botany.mjs';
import { skylight } from '../styx/landscape-maps.mjs';

const catalog = JSON.parse(fs.readFileSync(new URL('./landscape-lock.json', import.meta.url)));
test('all production palettes have traceable CC0 files and a closed list of sources', () => {
  for (const environment of environments) {
    const plan = directStory({ ...orchardDemo, environment });
    const assets = credits(plan);
    assert.ok(validateAssetManifest({ assets }).ok);
    assert.equal(assets.length, landscapeAssets(plan).length);
    for (const id of landscapeAssets(plan)) {
      assert.equal(assets.find((a) => a.id === 'polyhaven-' + id).license, 'CC0');
      for (const [key, spec] of Object.entries(catalog[id].files)) {
        assert.ok(!key.includes('..') && !path.isAbsolute(key));
        assert.equal(new URL(spec.url).origin, 'https://dl.polyhaven.org');
        assert.match(spec.sha256, /^[0-9a-f]{64}$/);
        assert.ok(spec.size > 0);
      }
    }
  }
  assert.deepEqual(landscapeAssets(directStory({ ...orchardDemo, setPath: 'sets/court.glb' })), [SKY]);
  assert.throws(() => directStory({ ...orchardDemo, landscape: 'broken' }));
});
test('procedural and legacy plans stay offline, corrupt files are rejected before rendering', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const plan = directStory({ ...orchardDemo, setPath: 'sets/court.glb' });
  const target = path.join(dir, 'landscape', SKY, 'sky.hdr');
  let count = 0;
  const bad = (_url, out) => {
    count++;
    fs.writeFileSync(out, 'invalid');
  };
  await prepareLandscape(directStory({ ...orchardDemo, landscape: 'procedural' }), dir, bad);
  await prepareLandscape({}, dir, bad);
  assert.equal(count, 0);
  await assert.rejects(prepareLandscape(plan, dir, bad), /SHA-256/);
  assert.ok(!fs.existsSync(target));
  fs.writeFileSync(target, 'user file');
  await assert.rejects(prepareLandscape(plan, dir, bad), /Unexpected content/);
  assert.equal(fs.readFileSync(target, 'utf8'), 'user file');
  assert.equal(count, 1);
});
test('natural presets support direct seeking and avoid nonfinite transforms', () => {
  for (const environment of environments) {
    const scene = new T.Scene();
    const maps = {};
    const models = {};
    for (const id of landscapeAssets(directStory({ ...orchardDemo, environment }))) {
      if ([GRASS, FERN].includes(id))
        models[id] = Array.from(
          { length: 10 },
          () => new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial()),
        );
      else maps[id] = { map: new T.Texture(), normalMap: new T.Texture(), aoMap: new T.Texture() };
    }
    const world = createScenery(scene, { environment, seed: 7, assets: { maps, models } });
    function sample(time, section) {
      world.update(time, section, 0.65);
      scene.updateMatrixWorld();
      const states = [];
      scene.traverse((o) => {
        if (o.isInstancedMesh) assert.ok(o.instanceMatrix.array.every(Number.isFinite));
        assert.ok(o.matrixWorld.elements.every(Number.isFinite));
        states.push([o.visible, ...o.matrixWorld.elements]);
      });
      return states;
    }
    const first = sample(2, false);
    sample(7, true);
    assert.deepEqual(sample(2, false), first);
  }
});
test('staging stays level, graded verge varies, botanical meshes have usable normals', () => {
  assert.ok(Math.abs(heightAt(0, 0)) < 0.01);
  assert.ok(bank(0, 0) < 0.1 && bank(2, 0) > 0.9);
  assert.ok(Math.abs(heightAt(3, 2) - heightAt(4, -3)) > 0.001);
  for (const geo of [papaya(), compoundLeaf(), compoundLeaf('palm'), compoundLeaf('forest', false)]) {
    const { position, color, normal } = geo.attributes;
    assert.equal(color.count, position.count);
    assert.ok(normal.array.every(Number.isFinite));
    assert.ok(geo.index.array.every((i) => i < position.count));
  }
});
test('HDR downsampling preserves sky orientation and limits isolated sun peaks', () => {
  const data = new Uint16Array(16 * 8 * 4).fill(T.DataUtils.toHalfFloat(0.5));
  data[0] = T.DataUtils.toHalfFloat(4200);
  const tex = skylight({ image: { data, width: 16, height: 8 }, flipY: true });
  assert.equal(tex.image.width, 2);
  assert.equal(tex.flipY, true);
  assert.ok(T.DataUtils.fromHalfFloat(tex.image.data[0]) < 0.6);
  assert.equal(T.DataUtils.fromHalfFloat(tex.image.data[4]), 0.5);
});

test('low-angle interior shots see a ceiling above the back wall', () => {
  for (const environment of ['house', 'school', 'hospital']) {
    const scene = new T.Scene();
    const wood = { map: new T.Texture(), normalMap: new T.Texture(), aoMap: new T.Texture() };
    const assets = { maps: { old_wood_floor: wood } };
    const { root } = createScenery(scene, { environment, seed: 7, assets });
    scene.updateMatrixWorld();
    const ray = new T.Raycaster(new T.Vector3(0, 1.5, 2), new T.Vector3(0, 0.52, -1).normalize());
    const [surface] = ray.intersectObject(root);
    assert.ok(surface && surface.point.y > 3.4 && surface.point.z > -4, environment);
  }
});
