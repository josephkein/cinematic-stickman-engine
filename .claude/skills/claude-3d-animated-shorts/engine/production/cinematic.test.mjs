import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { directStory, orchardDemo, environments, suggestAction } from './cinematic.mjs';
import { getProductionFrame } from './timeline.mjs';
import { placeCamera, reviewFrame, shotTargets } from './camera-rig.mjs';
import { createScenery, box } from '../styx/scenery.mjs';
import { orchardProps, pinLimb, fallingHeight } from '../styx/action-stage.mjs';

test('starter and cinematic CLI both scaffold outside Git, refuse overwrites', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'styx-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const make = (...args) =>
    execFileSync(process.execPath, [fileURLToPath(new URL('./new-episode.cjs', import.meta.url)), ...args], {
      env: { ...process.env, STICKMAN_PRODUCTIONS_DIR: dir },
      stdio: 'pipe',
      encoding: 'utf8',
    }).trim();
  assert.ok(existsSync(join(make('starter'), 'scene', 'index.html')));
  const first = make('orchard', '--cinematic');
  assert.deepEqual(JSON.parse(readFileSync(join(first, 'scene', 'plan.json'))), directStory(orchardDemo));
  assert.throws(() => make('orchard', '--cinematic'));
});

test('timed Filipino narration controls action, environment and subtitle cues', () => {
  const plan = directStory({
    title: 'Sa bukid',
    beats: [
      { end: 1, text: 'Umakyat siya.' },
      { end: 2, text: 'Pumitas siya.' },
    ],
    words: [
      { text: 'Umakyat', start: 0.2, end: 0.8 },
      { text: 'siya.', start: 0.8, end: 0.95 },
    ],
  });
  assert.equal(plan.shots[0].environment, 'farm');
  assert.equal(plan.beats[0].action, 'climb');
  assert.equal(getProductionFrame(plan, 30).beat.action, 'pick');
  assert.equal(plan.tracks.captions[0].start, 6);
  assert.ok(plan.narration.required);
  assert.equal(suggestAction('The roots grow.'), 'roots');
  assert.throws(() => directStory({ beats: [{ end: 1 }, { end: 0.6 }] }));
  assert.throws(() => directStory({ beats: [{ end: 2, movement: 'missing' }] }));
  assert.throws(() => directStory({ beats: [{ end: 1 }], words: [{ text: 'x', start: 0.9, end: 2 }] }));
});

test('all 360 orchard camera samples fit their moving attention targets', () => {
  const c = new T.PerspectiveCamera(41, 9 / 16, 0.04, 145),
    plan = directStory(orchardDemo);
  for (let i = 0; i < 360; i++) {
    const { beat, tracks } = getProductionFrame(plan, i);
    const u = (i - beat.start) / (beat.end - beat.start - 1);
    const targets = shotTargets(beat.action, u, [0, beat.action === 'climb' ? u : 0, 0]);
    const fit = placeCamera(c, tracks.camera[0], u, targets);
    for (const [x, y, z, w, h] of targets)
      for (const sign of [-1, 1]) {
        const p = new T.Vector3(x + (sign * w) / 2, y + (sign * h) / 2, z);
        assert.deepEqual(reviewFrame(c, fit, { point: p }), []);
      }
  }
});
test('obstruction chooses an alternate camera lane, impossible framing emits QA', () => {
  const c = new T.PerspectiveCamera(40, 0.56, 0.04, 150);
  const wall = box(new T.Group(), 'red', [0, 1, 0.65], [0.18, 3, 0.2]);
  const solve = () =>
    placeCamera(c, { movement: 'static', view: { yaw: 0 } }, 0.5, [[0, 1, 0, 0.8, 1.7]], [wall]);
  assert.ok(solve().fits);
  assert.ok(Math.abs(c.position.x) > 0.1);
  wall.scale.x = 10;
  const fit = solve();
  assert.equal(fit.fits, false);
  assert.equal(reviewFrame(c, fit, { head: new T.Vector3(0, 1, 0) }, { hand: 0.23 }, [wall]).length, 3);
});
test('all eight scenery constructors are deterministic when seeking', () => {
  for (const environment of environments) {
    const scene = new T.Scene();
    const set = createScenery(scene, { environment, seed: 100 });
    function sample(t) {
      set.update(t);
      scene.updateMatrixWorld();
      const result = [];
      scene.traverse((o) => result.push(...o.matrixWorld.elements));
      return result;
    }
    const first = sample(0.5);
    assert.ok(first.length > 200 && first.every(Number.isFinite));
    sample(5.25);
    assert.deepEqual(sample(0.5), first);
  }
});
test('arm solve respects transformed parent, naturally limits unreachable grips', () => {
  const [base, upper, lower, end] = Array.from({ length: 4 }, () => new T.Group());
  base.add(upper);
  upper.add(lower);
  lower.add(end);
  base.position.x = 2;
  base.scale.set(1.2, 1.2, 1.2);
  lower.position.y = end.position.y = -0.2;
  end.name = 'leftHand';
  assert.ok(pinLimb(base, end.name, [2.2, 0.2, 0]) < 1e-6);
  assert.ok(pinLimb(base, end.name, [4, 0, 0]) > 1);
});
test('tree, fruit, ladder and soil states rewind together', () => {
  const props = orchardProps(new T.Scene(), 10);
  const start = props.prize.position.clone();
  props.update(4, { section: true, bend: 0.7, split: 1, fall: 1 });
  assert.ok(props.soil.visible && props.ladder.rotation.z > 1);
  assert.ok(props.prize.position.distanceTo(start) > 1);
  props.update(0, {});
  assert.ok(props.prize.position.distanceTo(start) < 1e-6);
  assert.equal(props.soil.visible, false);
  assert.equal(fallingHeight(2.3, 2), 0);
});
