// Original vector artwork in rig coordinates (1000 drawing units per world unit).
// Only the head, costume and face details change. Native eyes, voice, limb cards,
// attachment anchors, pose transforms and the shadow/depth passes stay active.
import * as T from 'three';
const ink = '#251c30',
  white = '#fffaf1',
  silver = '#f7f5ed',
  pewter = '#798499';
const cache = new WeakMap();

function pen(g) {
  g.lineCap = g.lineJoin = 'round';
  function paint(path, fill, sw, col) {
    if (fill) {
      g.fillStyle = fill;
      g.fill(path);
    }
    if (sw) {
      g.strokeStyle = col;
      g.lineWidth = sw;
      g.stroke(path);
    }
  }
  function path(d, fill = null, sw = 10, col = ink) {
    paint(new Path2D(d), fill, sw, col);
  }
  function oval(x, y, w, h, fill, sw = 0, col = ink) {
    const p = new Path2D();
    p.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    paint(p, fill, sw, col);
  }
  const mirror = (fn) => {
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      fn(sign);
      g.restore();
    }
  };
  return { g, path, oval, mirror };
}

function salakot({ g, path, oval }, L, side, back) {
  g.save();
  g.rotate(side ? 0.06 : back ? 0.068 : -0.068);
  // Curved underside, raised crown, split bamboo ribs and a woven edge.
  oval(0, -139, 352, 50, '#a45b2d', 14);
  path(
    'M-350 -142 Q-248 -182 -119 -273 Q-37 -335 0 -336 Q48 -334 123 -275 Q252 -178 350 -142 Q224 -79 0 -82 Q-222 -79 -350 -142Z',
    L.hatCol,
    15,
  );
  path('M-319 -139 Q-201 -183 -89 -266 Q-29 -309 2 -319 Q-67 -223 -123 -131Z', '#ffdb7b', 0);
  path('M17 -323 Q85 -238 155 -137 L319 -141 Q223 -174 110 -276Z', '#d79039', 0);
  for (let i = -4; i <= 4; i++) {
    const x = i * 70;
    path('M0 -327 Q' + x * 0.55 + ' -206 ' + x + ' ' + (-116 - i * i * 1.3), null, 5, '#af692c');
  }
  for (const y of [-220, -184]) path('M-135 ' + y + ' q135 39 270 0', null, 4, '#b87830');
  path('M-335 -145 Q0 -85 335 -145 L321 -127 Q0 -42 -321 -127Z', L.hatBand, 8);
  path('M-303 -129 Q0 -67 303 -129', null, 4, '#fce8ae');
  for (let x = -255; x <= 255; x += 30) {
    const y = -88 - x * x * 0.00046;
    path('M' + (x - 5) + ' ' + (y - 6) + ' l10 11', null, 4, '#fff0b2');
  }
  oval(0, -338, 23, 13, '#aa602d', 9);
  if (!back) {
    g.translate(side ? 148 : -131, -107);
    path('M-34 -3 L0 -30 L34 -3 L0 24Z', L.accent, 7);
    path('M-12 -3 L0 -14 L12 -3 L0 8Z', '#ffdf7f', 0);
  }
  g.restore();
}

function face(P, L, view) {
  const { g, path, oval, mirror } = P;
  const juan = L.portrait === 'juan',
    rosa = L.portrait === 'rosa',
    side = view === 'side',
    back = view === 'back';
  if (rosa) {
    oval(side ? -195 : 50, -247, 101, 94, L.hair, 16);
    path(side ? 'M-255 -260 Q-229 -316 -175 -307' : 'M-9 -264 Q19 -317 75 -307', null, 11, '#75526d');
  }
  const outline = juan
    ? 'M-246 -36 Q-245 -239 -14 -246 Q221 -259 247 -42 Q273 134 126 217 Q-10 286 -143 210 Q-273 140 -246 -36Z'
    : rosa
      ? 'M-240 -9 C-240 -334 238 -341 240 -16 Q248 152 89 232 Q0 269 -88 232 Q-249 156 -240 -9Z'
      : 'M-249 -26 Q-246 -237 -8 -244 Q242 -244 252 -36 Q283 158 169 211 Q11 273 -157 217 Q-276 170 -249 -26Z';
  path(outline, back ? L.hair : white, 18);
  if (!back) {
    g.save();
    g.clip(new Path2D(outline));
    path('M-268 12 Q-185 292 152 192 Q-83 348 -256 169Z', '#e5dce1', 0);
    if (juan) path('M-261 -141 L259 -176 L255 -66 Q28 -17 -267 -54Z', '#eaded0', 0);
    g.restore();
  }
  if (juan) {
    if (back) {
      path(
        'M-239 -41 Q-287 67 -202 154 L-213 113 Q-110 216 0 185 Q132 227 210 117 L207 152 Q280 71 240 -40',
        L.hair,
        12,
      );
      path('M-184 54 Q-158 115 -81 131 M128 99 Q179 83 188 41', null, 11, silver);
    } else if (side) {
      path(
        'M-231 -122 Q-269 -22 -235 44 L-245 38 Q-232 98 -196 118 Q-118 133 -70 29 L-57 47 Q-21 19 -24 -96Z',
        L.hair,
        13,
      );
      path('M-231 -64 Q-228 -3 -186 25 M-193 -72 Q-184 -31 -151 -15', null, 13, silver);
    } else
      mirror(() => {
        path(
          'M215 -127 Q178 -71 188 -14 L204 -30 Q201 13 232 46 Q263 -11 236 -127Z',
          L.hair,
          11,
        );
        path('M225 -75 Q220 -37 232 -12', null, 10, silver);
      });
    salakot(P, L, side, back);
  } else if (rosa) {
    if (!back) {
      path(
        side
          ? 'M-239 50 Q-326 -205 -93 -256 Q169 -317 230 -116 Q127 -110 41 -175 Q6 -54 -66 -9 Q-120 55 -196 97Z'
          : 'M-234 49 Q-316 -202 -99 -252 Q156 -325 238 -126 Q276 -32 230 29 Q175 -19 150 -139 Q64 -58 -127 -82 L-82 -127 Q-184 -82 -234 49Z',
        L.hair,
        16,
      );
      path('M-190 -144 Q-146 -204 -64 -213 M-82 -159 Q-8 -166 33 -210', null, 12, '#734968');
    }
    g.save();
    g.translate(side ? -171 : back ? 188 : -192, -161);
    for (let j = 0; j < 5; j++) {
      g.rotate((2 * Math.PI) / 5);
      oval(0, -32, 26, 34, L.hatCol, 7);
    }
    oval(0, 0, 24, 24, L.hatBand, 8);
    g.restore();
  } else {
    if (!back) {
      path(
        side
          ? 'M-233 -139 L214 -149 Q203 -58 126 -76 L149 -113 Q21 -71 -34 -99 L-60 39 L-96 18 Q-143 82 -238 84 Q-271 -4 -233 -139Z'
          : 'M-251 33 Q-300 -228 -22 -236 Q255 -256 249 32 L195 -95 Q125 -45 77 -90 L107 -114 Q14 -71 -54 -98 Q-127 -43 -192 -92 L-205 10Z',
        L.hair,
        14,
      );
    }
    g.save();
    g.rotate(0.105);
    path('M-260 -137 Q-252 -314 -37 -311 Q165 -328 234 -160 L243 -126 Q-27 -101 -260 -137Z', L.hatCol, 16);
    path('M-101 -303 Q-6 -255 -14 -129 M-236 -160 L222 -150', null, 8, '#882833');
    oval(-43, -316, 25, 12, L.hatBand, 8);
    if (!back) {
      path(
        side
          ? 'M-7 -142 Q223 -185 352 -124 Q380 -95 322 -88 L23 -106Z'
          : 'M-226 -136 Q0 -208 240 -135 Q215 -80 64 -104 Q-90 -119 -226 -136Z',
        L.hatBand,
        13,
      );
      g.translate(side ? 115 : 18, -228);
      path('M0 24 Q-41 21 -44 -15 Q-3 -15 0 24 Q4 -24 46 -28 Q42 13 0 24Z', '#ffdf79', 6);
    }
    g.restore();
  }
}

function features({ path, oval, mirror }, L) {
  mirror(() => {
    oval(135, 51, 32, 16, '#f4baa2');
    if (L.portrait === 'juan') {
      path('M122 -6 l23 -9 M124 7 l22 6 M51 31 Q78 46 100 30 M108 79 Q127 90 126 110', null, 5.5, '#885f59');
      path('M0 49 Q-1 29 40 30 Q75 31 95 59 Q110 76 139 65 Q124 103 76 97 L83 85 Q40 98 0 71', L.hair, 9);
      path('M9 53 Q34 23 81 60 Q43 46 9 70Z', silver, 0);
      path('M51 61 Q72 78 97 77', null, 5, pewter);
    } else if (L.portrait === 'rosa') {
      path('M16 0 Q22 -42 142 -38 L129 16 Q124 51 77 50 Q25 52 16 0Z', null, 10, '#55213c');
      path('M45 -14 L67 -21', null, 6, '#fff');
    } else
      for (const [x, y] of [
        [124, 48],
        [144, 42],
        [139, 57],
      ])
        oval(x, y, 4, 4, '#a45a43');
  });
  if (L.portrait === 'juan') {
    path('M-32 38 Q-24 12 0 19 Q31 17 32 41 Q-4 65 -32 38Z', '#f4b79a', 8);
    path('M-25 180 Q-2 191 21 178', null, 5, '#997977');
  }
  if (L.portrait === 'rosa') path('M-16 0 Q0 -13 16 0', null, 9, '#55213c');
}

function silverBrows({ g, path, mirror }, mood) {
  mirror((sign) => {
    const angle =
      { worried: -0.27, sad: -0.27, tired: -0.18, angry: 0.32, rage: 0.32, smirk: 0.13, wink: -0.17 }[mood] ||
      0;
    g.translate(77, ['surprised', 'shock', 'fake'].includes(mood) ? -13 : 0);
    g.rotate(-angle * (mood === 'smirk' ? sign : 1));
    path('M-57 4 Q-54 -22 -13 -22 Q31 -28 62 6 L38 3 L49 16 Q-3 0 -40 18Z', '#bac5d3', 8);
    path('M-42 3 Q-22 -18 21 -9', null, 7, silver);
  });
}

function costume({ g, path, oval }, L, view) {
  const side = view === 'side',
    back = view === 'back',
    rosa = L.portrait === 'rosa';
  g.scale(side ? 0.78 : 1, 1);
  const body = rosa
    ? 'M-142 -369 Q-124 -499 0 -495 Q128 -495 142 -369 L133 -261 L198 25 Q0 92 -198 25 L-133 -261Z'
    : 'M-150 -344 Q-160 -484 0 -483 Q144 -480 149 -357 Q204 -115 163 9 Q153 70 0 66 Q-142 73 -162 9 Q-195 -109 -150 -344Z';
  path(body, L.main, 16);
  g.save();
  g.clip(new Path2D(body));
  path('M-200 -94 Q-40 -69 206 -88 L202 90 L-202 90Z', L.pants, 10);
  if (L.portrait === 'juan') {
    if (!back) {
      g.translate(side ? 85 : 0, 0);
      path('M0 -376 L0 -85', null, 7, '#102f64');
      for (let y = -265; y < -85; y += 63) oval(-14, y, 9, 9, '#ffc05a', 4);
      path('M31 -253 H132 L126 -167 L82 -143 L34 -167Z', '#407fcc', 8);
      path('M42 -239 L121 -239', null, 6, '#9cc9f0');
      path('M86 -168 Q44 -194 50 -218 Q81 -217 86 -168 Q88 -206 114 -219 Q119 -191 86 -168Z', '#ffd459', 3);
    }
    path('M-180 -471 L-145 -391 L-12 -315 L142 -399 L171 -470Z', L.accent, 11);
    path('M-139 -416 L-10 -342 L146 -423', null, 9, '#ffca66');
    if (!back) {
      path('M-19 -327 Q-37 -261 -105 -247 L-86 -291 L-117 -309 L-34 -350Z', L.accent, 9);
      oval(-27, -339, 31, 25, '#fb6b38', 9);
    }
  } else if (rosa) {
    if (!back) {
      path(
        'M-123 -420 L-103 -278 Q4 -265 103 -278 L120 -420 M-104 -278 L-149 -14 Q17 14 153 -14 L104 -278',
        L.accent,
        14,
      );
      path('M-86 -168 H86 Q99 -63 0 -65 Q-90 -63 -86 -168Z', L.second, 8);
      for (const x of [-45, 0, 45]) oval(x, -124, 11, 11, L.main);
    }
    path('M-160 -212 H164', null, 26, L.second);
  } else {
    for (let y = -310; y < -108; y += 55) path('M-188 ' + y + ' h376', null, 14, '#ffcb69');
    if (!back) {
      path('M-73 -445 L0 -333 L73 -445', L.second, 9);
      path('M45 -451 L127 -439 L149 -141 L49 -150Z', L.accent, 9);
      for (let x = 64; x < 135; x += 32) path('M' + x + ' -420 l7 265', null, 6, '#87e2bf');
      for (let y = -350; y < -150; y += 38) path('M49 ' + y + ' l88 7', null, 6, L.second);
    }
  }
  g.restore();
  path(body, null, 15);
}

// Reuse a small set of immutable cards for each design and view. All transformations
// are applied anew on each pose so seeking backwards never accumulates scaling.
function card(L, key, w, h, x, y, draw, head = false) {
  if (!cache.has(L)) cache.set(L, new Map());
  const cards = cache.get(L);
  if (!cards.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d');
    g.translate(x, y);
    draw(pen(g));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const Material = head ? T.MeshLambertMaterial : T.MeshBasicMaterial;
    cards.set(key, new Material({ map, side: T.DoubleSide, alphaTest: 0.5, alphaToCoverage: true }));
  }
  return cards.get(key);
}

// The rig rebuilds its hierarchy each frame. Mount the complete head on the
// actor root, outside the shoulder, squash and nod transforms. Only full-body
// displacement (e.g. a jump or the seated hip height) changes the mount.
export function mountPortrait(root, head, { view, dir, S }, neckHeight, profileOffset) {
  const depth = head.parent.position.z;
  const center = head.position.y;
  root.add(head);
  head.position.set(dir * S * profileOffset, S * (neckHeight + center), S * depth);
  head.rotation.set(0, 0, 0);
  head.scale.set(dir * S, S, S);
  if (view === 'back') return;
  const group = head.children.find((child) => child.isGroup);
  const side = view === 'side';
  group.position.set(side ? 0.105 : 0, -0.016, group.position.z);
  group.scale.set(side ? 0.78 : 1, 1, 1);
  const [, brows, mouth] = group.children;
  brows.position.x = 0;
  mouth.position.x = side ? 0.012 : 0;
}

export function applyPortrait(root, L, frame, pose, rig, person) {
  const { view } = frame;
  const head = root.getObjectByName('head');
  const torso = head?.parent?.parent;
  const body = torso?.children.find((o) => o.isMesh);
  const skull = head?.children.find((o) => o.isMesh);
  const faceGroup = head?.children.find((o) => o.isGroup);
  if (!body || !skull || (view !== 'back' && faceGroup?.children.length !== 4))
    throw Error('Incompatible character rig. Rebuild the bundled runtime with styx/setup.cjs.');
  body.material = card(L, 'coat-' + view, 520, 735, 260, 600, (p) => costume(p, L, view));
  body.scale.x = 0.52;
  skull.material = card(L, 'head-' + view, 820, 840, 410, 474, (p) => face(p, L, view), true);
  skull.scale.set(0.82, 0.84, 1);
  skull.position.y = 0.054;
  let neckHeight = rig.T + rig.S + rig.FH + rig.NECK;
  if (person.sit) neckHeight = torso.parent.position.y + rig.NECK;
  // Follow the jump and landing without stretching the artwork.
  if (person.act === 'bounce') neckHeight = (torso.parent.position.y + rig.NECK) * pose.sq;
  const offset = view === 'side' && L.portrait === 'juan' && !person.sit ? 0.065 : 0;
  mountPortrait(root, head, frame, neckHeight, offset);
  if (view === 'back') return;
  const [, brows, mouth, details] = faceGroup.children;
  details.material = card(L, 'details', 440, 400, 220, 200, (p) => features(p, L));
  details.scale.set(0.44, 0.4, 1);
  if (L.portrait === 'juan') {
    brows.material = card(L, 'brows-' + pose.expr, 340, 138, 170, 69, (p) => silverBrows(p, pose.expr));
    brows.scale.set(0.34, 0.138, 1);
    brows.position.y = 0.06 + Math.min(0.006, pose.brow);
    mouth.position.y -= 0.011;
  } else {
    brows.position.y = Math.min(0.058, brows.position.y);
  }
}
