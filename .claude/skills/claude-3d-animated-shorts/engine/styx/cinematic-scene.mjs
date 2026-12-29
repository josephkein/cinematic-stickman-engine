import * as T from 'three';
import { getProductionFrame } from '../production/timeline.mjs';
import { drawCaption } from '../production/captions.mjs';
import { placeCamera, reviewFrame, shotTargets } from '../production/camera-rig.mjs';
import { createStyxActor, defineStyxCharacter, updateStyxCharacters } from './characters.mjs';
import { applyEnvironmentLighting } from './environment.mjs';
import { addStyxLighting, configureShadowLight } from './lighting.mjs';
import { loadLandscape } from './landscape-maps.mjs';
import { createScenery } from './scenery.mjs';
import { orchardProps, weather, ease } from './action-stage.mjs';
import { makeEpisodePost } from '../post.js';

const json = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw Error('Unable to load ' + path);
  return response.json();
};
const [plan, { lead }] = await Promise.all([json('./plan.json'), json('./cast.json')]);
const query = new URLSearchParams(location.search);
const width = +query.get('w') || plan.width,
  height = +query.get('h') || plan.height;
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setSize(width, height);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const canvas = document.createElement('canvas'),
  ctx = canvas.getContext('2d', { alpha: false });
canvas.width = width;
canvas.height = height;
document.body.appendChild(canvas);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(41, width / height, 0.035, 145);
const lights = addStyxLighting(scene, 'day', { shadows: true });
applyEnvironmentLighting(scene, lights);
lights.sun.position.set(-6, 10, 5);
configureShadowLight(lights.sun, {
  mapSize: width < 220 ? 512 : width < 500 ? 1024 : 2048,
  extent: 6,
  normalBias: 0.012,
});
const { seed, strict } = plan.cinematic;
const environment = plan.assets.environments.find((asset) => asset.id === plan.shots[0].environment);
const assets = plan.cinematic.landscape === 'natural' ? await loadLandscape(plan, scene) : null;
if (assets) {
  lights.sky.intensity = 1.19;
  lights.ambient.intensity = 0.32;
  lights.sun.intensity = 3.22;
  lights.rim.intensity = 0.48;
  scene.fog.color.set('#c2def1');
}
async function buildSet() {
  if (!environment.path) return createScenery(scene, { environment: environment.id, seed, assets });
  const { loadStyxSet } = await import('./set-model.mjs');
  const { root, animations } = await loadStyxSet(scene, new URL(environment.path, document.baseURI));
  const mixer = new T.AnimationMixer(root),
    blockers = [];
  for (const clip of animations) mixer.clipAction(clip).play();
  root.traverse((o) => {
    if (o.isMesh && o.userData.cameraBlocker) blockers.push(o);
  });
  return {
    root,
    blockers,
    indoor: ['house', 'school', 'hospital'].includes(environment.id),
    update(t) {
      mixer.setTime(t);
    },
  };
}
const set = await buildSet();
const climate = set.indoor ? null : weather(scene, lights, seed, !!assets);
const props = orchardProps(scene, seed, assets);
const actor = createStyxActor(scene, { who: defineStyxCharacter(lead.id, lead), p: [0, 0, 0] });
const post = plan.cinematic.fast
  ? null
  : makeEpisodePost(renderer, scene, camera, {
      vignette: false,
      litCharacters: true,
      bloom: 0.035,
      grain: 0,
      sceneInk: !assets,
    });
if (post) post.bokeh.uniforms.aperture.value = 0;

const actions = plan.tracks.animation.map((a) => a.action);
const haveTree =
  plan.shots[0].environment === 'farm' ||
  actions.some((a) => ['climb', 'pick', 'roots', 'bend', 'split', 'grow'].includes(a));
const active = (frame, event) => frame >= event.start && frame < event.end;
const seen = new Set();
window.DUR = plan.duration;
window.frame = (seconds) => {
  const frame = T.MathUtils.clamp(
    Math.round(seconds * plan.fps),
    0,
    Math.round(plan.duration * plan.fps) - 1,
  );
  const t = frame / plan.fps;
  const { shot, tracks } = getProductionFrame(plan, frame);
  const { action, start, end } = tracks.animation[0];
  const u = (frame - start) / Math.max(1, end - start - 1),
    f = ease(u);
  const walking = ['walk', 'run'].includes(action),
    climbing = action === 'climb',
    picking = action === 'pick';
  const section = action === 'roots',
    onLadder = climbing || picking;
  const sectionOnly = section || action === 'split';
  // Each foot stays on its rung while the other swings. Root height follows the lower support.
  const phase = climbing ? 7 * f : 7;
  const step = Math.min(6, Math.floor(phase));
  const feet = [0, 1].map((side) => {
    const before = Math.max(0, step - (step % 2 === side ? 1 : 0));
    return 0.2 * Math.min(6, before + (side === step % 2 ? (step === 0 ? 1 : 2) * ease(phase - step) : 0));
  });
  const p = [walking ? -1.42 * (1 - f) : 0, onLadder ? Math.min(...feet) : 0, 0];
  set.root.visible = !section || !environment.path;
  const wet = action === 'rain' ? ease(u * 5) : 0;
  set.update(t, section, wet);
  climate?.(t, wet);
  if (assets) {
    scene.backgroundRotation.y = 1.35 + t * 0.0017;
    scene.backgroundIntensity = 0.89 - 0.49 * wet;
    scene.environmentIntensity = 0.46 - 0.17 * wet;
    scene.fog.density = 0.019 + wet * 0.029;
  }
  props.root.visible = haveTree;
  props.ladder.visible = onLadder || action === 'fall';
  props.update(t, {
    section,
    split: action === 'split' ? f : 0,
    bend: action === 'bend' ? f : 0,
    fall: action === 'fall' ? (frame - start) / plan.fps : 0,
    growth: section || action === 'grow' ? f : 1,
    ripeness: action === 'grow' ? f : 1,
  });
  actor.object.visible = !sectionOnly;
  if (plan.tracks.animation.some((a) => a.action === 'pick' && a.end <= frame)) props.prize.visible = false;
  else props.prize.visible = true;
  const contacts = {};
  if (onLadder) {
    for (const [side, offset] of [
      ['left', 0],
      ['right', 1],
    ]) {
      // Alternate planted feet and slide the free hand to the next rung.
      const lifted = climbing && step % 2 === offset;
      const y = feet[offset];
      contacts[side + 'Foot'] = [offset ? 0.067 : -0.067, y + 0.035, -0.024];
      contacts[side + 'Hand'] = [offset ? 0.21 : -0.21, p[1] + 0.98 + (lifted ? 0.12 : 0), -0.04];
    }
  }
  if (picking) {
    const reach = ease(u * 2),
      pull = ease((u - 0.5) * 2);
    props.prize.position.set(0.32 + 0.024 * pull, 2 - 0.245 * pull, 0.038);
    contacts.rightHand = [0.21 + 0.11 * reach + 0.024 * pull, 2.18 - 0.18 * reach - 0.245 * pull, 0.025];
  }
  const pleased =
    lead.portrait &&
    (action === 'reveal' ||
      action === 'grow' ||
      (picking && u > 0.62) ||
      (action === 'walk' && lead.portrait === 'juan'));
  Object.assign(actor.state, {
    p,
    act: walking
      ? 'walk'
      : action === 'shock'
        ? 'shrug'
        : action === 'reveal'
          ? 'cheer'
          : action === 'speak'
            ? 'talk'
            : action === 'tall'
              ? 'point'
              : 'idle',
    expr: action === 'shock' || action === 'fall' ? 'surprised' : pleased ? 'happy' : 'proud',
    talk: action === 'speak' && !!plan.narration.words?.some((word) => active(frame, word)),
    view: walking ? 'side' : 'front',
    dir: 1,
    pace: action === 'run' ? 2.7 : 1.15,
    gaze: haveTree ? [0.61, 2.22, -0.12] : [0, 1, 4],
    lf: frame - start,
    contacts,
    hands: onLadder ? { left: 'grip', right: 'grip' } : {},
  });
  const cue = { ...tracks.camera[0] };
  if (section) cue.view = { pitch: -0.12, ...cue.view };
  const targets = shotTargets(action, u, p);
  const fit = placeCamera(camera, cue, u, targets, set.blockers);
  if (post) {
    post.bokeh.uniforms.focus.value = fit.focus;
    post.render(t);
  } else {
    updateStyxCharacters(scene, camera, t, 'day', 0, { litCharacters: true });
    renderer.render(scene, camera);
  }
  const head = actor.getAnchor('head');
  const anchors = sectionOnly ? { detail: fit.aim } : { head };
  if (picking) anchors.fruit = props.prize.position;
  const issues = reviewFrame(camera, fit, anchors, actor.state.contactErrors, set.blockers);
  window.frameQA = { frame, shot: shot.id, issues };
  for (const issue of issues) {
    if (strict) throw Error(shot.id + ' frame ' + frame + ': ' + issue);
    const key = shot.id + issue.split(' by ')[0];
    if (!seen.has(key)) console.warn('Visual QA ' + frame + ' ' + issue);
    seen.add(key);
  }
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(renderer.domElement, 0, 0);
  const focus = (sectionOnly ? fit.aim : head).clone().project(camera);
  drawCaption(ctx, tracks.captions[0], frame, {
    width,
    height,
    avoid: {
      x: 0.5 + focus.x * 0.5 - 0.19,
      y: 0.5 - focus.y * 0.5 - 0.12,
      width: 0.38,
      height: 0.24,
    },
  });
  return canvas.toDataURL('image/jpeg', 0.94);
};
// Prime lazily compiled shaders and native card textures before out-of-order captures.
window.frame(0);
window.ready = true;
