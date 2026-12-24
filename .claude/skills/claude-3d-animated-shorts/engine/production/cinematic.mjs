import { alignWords, buildCaptionCues } from './captions.mjs';
import { validateProduction } from './timeline.mjs';

const settings = {
  beach: /beach|ocean|shore|dagat|baybay/,
  hospital: /hospital|clinic|ospital/,
  school: /school|classroom|paaralan|eskwela/,
  house: /house|kitchen|home|bahay/,
  city: /city|street|lungsod|siyudad/,
  village: /village|barangay|baryo/,
  forest: /forest|jungle|woods|gubat/,
  farm: /farm|tree|orchard|papaya|bukid|puno|tanim/,
};
export const environments = Object.keys(settings);
export function inferEnvironment(text) {
  return environments.find((key) => settings[key].test(text.toLowerCase())) || 'farm';
}

// Explicit actions always win over language hints. [framing, movement, cue].
const grammar = {
  roots: ['cross-section', 'pedestal', /root|ugat|underground|ilalim ng lupa/],
  split: ['macro', 'dolly-push', /split|cut the|hiwa|hati/],
  bend: ['wide', 'dolly-pull', /bend|yuko|baluktot/],
  fall: ['wide', 'dolly-pull', /fall|fell|hulog|bagsak/],
  pick: ['medium-close-up', 'dolly-push', /pick|harvest|p(um|in)?itas|ani\b/],
  climb: ['medium', 'pedestal', /climb|akyat|hagdan/],
  tall: ['environmental-reveal', 'crane', /tall|height|taas|tower/],
  run: ['wide', 'follow', /\brun|takbo/],
  walk: ['medium', 'tracking', /walk|lakad/],
  shock: ['reaction', 'dolly-push', /shock|gulat|surprise/],
  rain: ['wide', 'parallax', /rain|ulan/],
  detail: ['macro', 'dolly-push', /detail|inspect|examine|tingnan/],
  grow: ['wide', 'crane', /grow|tubo|ripen/],
  reveal: ['wide', 'reveal', /reveal|finally|wakas/],
  hold: ['medium', 'static', /pause|wait/],
  speak: ['medium', 'dolly-push', /.*/],
};
export function suggestAction(text) {
  return Object.keys(grammar).find((k) => grammar[k][2].test(text.toLowerCase()));
}
export const orchardDemo = {
  title: 'After the rain',
  environment: 'farm',
  beats: [
    { end: 1.5, action: 'walk' },
    { end: 3.5, action: 'tall' },
    { end: 5.5, action: 'climb' },
    { end: 7, action: 'pick' },
    { end: 8, action: 'rain' },
    { end: 10, action: 'roots' },
    { end: 12, action: 'grow' },
  ],
};

export function directStory({
  title = 'Cinematic short',
  environment,
  setPath,
  seed = 37,
  beats,
  fps = 30,
  width = 1080,
  height = 1920,
  words = [],
  captions = true,
  strict = false,
  fast = false,
  landscape = 'natural',
} = {}) {
  if (!Array.isArray(beats) || !beats.length) throw Error('Supply timed beats');
  const location = environment ?? inferEnvironment([title, ...beats.map((b) => b.text)].join(' '));
  if (!environments.includes(location)) throw Error('Unknown environment: ' + location);
  if (![strict, fast, captions].every((v) => typeof v === 'boolean'))
    throw Error('Expected boolean switches');
  if (!Number.isSafeInteger(seed)) throw Error('Expected integer seed');
  if (setPath !== undefined && (typeof setPath !== 'string' || !/^sets\/[a-z0-9_-]+\.glb$/i.test(setPath)))
    throw Error('Expected sets/name.glb');
  if (!['natural', 'procedural'].includes(landscape)) throw Error('Expected natural or procedural landscape');
  const plan = {
    title,
    fps,
    width,
    height,
    page: 'index.html',
    profile: 'balanced',
    mode: 'educational',
    cinematic: { seed, strict, fast, landscape },
    narration: { required: !!words.length },
    assets: {
      environments: [{ id: location, ...(setPath ? { path: setPath } : {}) }],
      characters: [{ id: 'lead' }],
      props: [{ id: 'tree' }, { id: 'ladder' }, { id: 'fruit' }],
    },
    beats: [],
    shots: [],
    tracks: { animation: [], camera: [], captions: [], audio: [], vfx: [] },
  };
  let start = 0;
  for (const [i, b] of beats.entries()) {
    const end = Math.round(b.end * fps);
    const action = b.action ?? suggestAction(b.text || '');
    if (!Object.hasOwn(grammar, action)) throw Error('Unknown action: ' + action);
    if (b.intensity !== undefined && (!Number.isFinite(b.intensity) || b.intensity < 0 || b.intensity > 1))
      throw Error('Invalid camera intensity');
    if (!Number.isSafeInteger(end) || end <= start) throw Error('Invalid beat end at ' + i);
    if (b.view !== undefined) {
      const { fov = 41, fill = 0.81, yaw = 0, pitch = 0 } = b.view;
      if (
        ![fov, fill, yaw, pitch].every(Number.isFinite) ||
        fov < 25 ||
        fov > 100 ||
        fill <= 0 ||
        fill > 1 ||
        Math.abs(pitch) > 1.2
      )
        throw Error('Invalid camera view');
    }
    const [framing, movement] = grammar[action];
    const shot = 'shot-' + i,
      interval = { start, end };
    plan.beats.push({ ...interval, id: 'beat-' + i, shot, purpose: b.text || action, action });
    plan.shots.push({
      ...interval,
      id: shot,
      environment: location,
      framing,
      movement: b.movement ?? movement,
      characters: action === 'roots' ? [] : ['lead'],
    });
    plan.tracks.camera.push({
      ...interval,
      shot,
      id: 'camera-' + i,
      movement: b.movement ?? movement,
      intensity: b.intensity ?? 0.65,
      ...(b.view ? { view: b.view } : {}),
    });
    plan.tracks.animation.push({ ...interval, shot, id: 'act-' + i, target: 'lead', action });
    start = end;
  }
  plan.duration = start / fps;
  if (words.length) {
    plan.narration.words = alignWords(words, { fps, totalFrames: start });
    if (captions) plan.tracks.captions = buildCaptionCues(plan.narration.words, { fps, maxWords: 4 });
  }
  const check = validateProduction(plan);
  if (!check.ok) throw Error(JSON.stringify(check.errors));
  return plan;
}
