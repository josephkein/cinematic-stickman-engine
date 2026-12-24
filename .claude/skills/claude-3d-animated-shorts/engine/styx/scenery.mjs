import * as T from 'three';
import { createSkyDome, createParkBench, createDecorativeFence } from './environment.mjs';
import { environments } from '../production/cinematic.mjs';

export function randomStream(seed) {
  let value = seed >>> 0;
  return () => (value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const cube = new T.BoxGeometry(),
  stone = new T.IcosahedronGeometry(1, 0);
const ball = new T.SphereGeometry(1, 12, 9),
  trunk = new T.CylinderGeometry(0.77, 1, 1, 9);
export function shape(parent, geometry, color, pos, size, cast = true) {
  const mat = color.isMaterial ? color : new T.MeshStandardMaterial({ color, roughness: 0.86 });
  const obj = new T.Mesh(geometry, mat);
  obj.scale.set(...size);
  obj.position.set(...pos);
  obj.castShadow = cast;
  obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
export const box = (parent, ...args) => shape(parent, cube, ...args);
export const oval = (parent, ...args) => shape(parent, ball, ...args);

// Seeded roughness and height detail. No network requests or canvas dependencies.
export function surface(color, rand, repeat = 7, relief = 0.018) {
  const n = 128,
    pixels = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = i >> 7;
    const grain =
      191 +
      rand() * 39 +
      13 * Math.sin(0.098175 * x + Math.cos(y * 0.14726) * 3) +
      10 * Math.sin(0.19635 * y);
    pixels.set([grain, grain, grain, 255], 4 * i);
  }
  const map = new T.DataTexture(pixels, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale: relief, roughnessMap: map });
}

// Batch repeated silhouettes into one draw per geometry and material.
function scatter(parent, geometry, items, shadows = true) {
  const mesh = new T.InstancedMesh(
    geometry,
    new T.MeshStandardMaterial({ side: T.DoubleSide }),
    items.length,
  );
  const pose = new T.Object3D();
  items.forEach(([color, p, s, rot = [0, 0, 0]], i) => {
    pose.position.set(...p);
    pose.scale.set(...s);
    pose.rotation.set(...rot);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, new T.Color(color));
  });
  mesh.receiveShadow = true;
  mesh.castShadow = shadows;
  parent.add(mesh);
  return mesh;
}

// Folded blade with a central ridge, drooping tip and irregular lobes.
export function frond() {
  const g = new T.BufferGeometry(),
    vertices = [],
    indices = [];
  const widths = [0.01, 0.07, 0.17, 0.09, 0.22, 0.15, 0.21, 0.08, 0.12, 0.03, 0.002];
  for (const [i, w] of widths.entries()) {
    const x = i / 10,
      y = 0.26 * Math.sin(x * 3.6);
    vertices.push(x, y - w * 0.44, -w, x, y, 0, x, y - w * 0.44, w);
    if (i) for (let j = i * 3 - 3; j < i * 3 - 1; j++) indices.push(j, j + 1, j + 3, j + 3, j + 1, j + 4);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function furnish(root, kind, rand) {
  const wood = surface('#c48957', rand, 2);
  box(root, wood, [0, -0.08, 0], [14, 0.16, 15]);
  box(root, '#d8e4d6', [0, 2, -4], [14, 4, 0.15]);
  for (const x of [-4, 4]) {
    box(root, '#88c8e5', [x, 1.85, -3.88], [2.8, 2, 0.08]);
    for (const dx of [-1.4, 0, 1.4]) box(root, '#fff7dc', [x + dx, 1.85, -3.8], [0.09, 2.15, 0.11]);
    box(root, '#fcf2d5', [x, 1.8, -3.8], [3, 0.09, 0.13]);
  }
  if (kind === 'school') {
    box(root, wood, [0, 1.65, -3.8], [4.4, 1.9, 0.18]);
    box(root, '#235548', [0, 1.65, -3.68], [4.2, 1.7, 0.08]);
    for (const x of [-2, -0.75, 0.75, 2])
      for (const z of [-2.45, -1.35]) {
        box(root, wood, [x, 0.59, z], [0.93, 0.08, 0.51]);
        for (const dx of [-0.37, 0.37]) box(root, '#47475d', [x + dx, 0.28, z], [0.08, 0.55, 0.4]);
        box(root, '#37648d', [x, 0.32, z + 0.48], [0.52, 0.64, 0.11]);
      }
  } else if (kind === 'hospital') {
    for (const x of [-1.65, 1.65]) {
      box(root, '#608493', [x, 0.27, -2.15], [1.32, 0.54, 2.05]);
      box(root, '#ebf6fb', [x, 0.64, -2.15], [1.34, 0.21, 2.07]);
      oval(root, 'white', [x, 0.81, -2.8], [0.47, 0.12, 0.31]);
      box(root, '#7cd2cf', [x, 0.75, -1.84], [1.35, 0.1, 1.47]);
      box(root, '#203e49', [x, 1.55, -3.7], [1.1, 0.58, 0.09]);
      for (let i = 0; i < 18; i++)
        box(root, '#7affb8', [x - 0.44 + i * 0.05, 1.56, -3.64], [0.03, 0.06 + rand() * 0.3, 0.01]);
    }
  } else {
    box(root, '#196a70', [0, 0.32, -2.5], [3.3, 0.54, 0.95]);
    box(root, '#227b80', [0, 0.82, -2.9], [3.3, 0.7, 0.22]);
    for (const x of [-1.2, 1.2])
      box(root, '#ffb447', [x, 0.85, -2.65], [0.55, 0.53, 0.28]).rotation.z = x * 0.16;
    box(root, wood, [0, 0.22, -1.27], [1.45, 0.44, 0.58]);
    oval(root, '#cd6049', [0, 0.58, -1.27], [0.19, 0.22, 0.19]);
  }
}

export function createScenery(scene, { environment = 'farm', seed = 37 } = {}) {
  if (!environments.includes(environment)) throw Error('Unknown scenery ' + environment);
  const rand = randomStream(seed),
    root = new T.Group(),
    blockers = [];
  scene.add(root);
  const indoor = ['school', 'house', 'hospital'].includes(environment);
  if (indoor) {
    furnish(root, environment, rand);
    return { root, indoor, blockers, update() {} };
  }
  const sky = createSkyDome(root, { radius: 100, cloudCount: 15, birdCount: 5 });
  sky.setColors('#145dcc', '#4fa8ff', '#fff4cc');
  const coast = environment === 'beach',
    city = environment === 'city',
    village = environment === 'village';
  const ground = surface(coast ? '#ffdb97' : city ? '#9098a2' : '#82c538', rand, 25);
  const geo = new T.PlaneGeometry(70, 56, 92, 80);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    p.setY(
      i,
      city || coast
        ? 0
        : Math.min(1, Math.max(0, Math.abs(x) - 2)) * (0.18 * Math.sin(0.55 * z) + rand() * 0.11),
    );
  }
  geo.computeVertexNormals();
  shape(root, geo, ground, [0, -0.005, -15], [1, 1, 1], false);
  const path = surface(city ? '#4c5264' : '#e5ab68', rand, 3);
  path.map.repeat.set(2, 18);
  const road = new T.PlaneGeometry(city ? 4 : 2.55, 44, 2, 88);
  road.rotateX(-Math.PI / 2);
  const v = road.attributes.position;
  if (!city)
    for (let i = 0; i < v.count; i++)
      v.setX(i, v.getX(i) + rand() * 0.19 + 0.32 * Math.sin(v.getZ(i) * 0.32));
  if (!coast) shape(root, road, path, [0, 0.002, -12], [1, 1, 1], false);
  const mountains = [],
    leaves = [],
    fruit = [],
    trees = [],
    grass = [],
    stones = [],
    buds = [],
    groves = [];
  for (let i = 0; i < 22; i++) {
    mountains.push([
      i % 2 ? '#478389' : '#528878',
      [(i - 11) * 4, 0, -32 - rand() * 6],
      [6 + rand() * 5, 4 + rand() * 10, 8],
    ]);
  }
  scatter(root, new T.ConeGeometry(1, 2, 9), mountains, false);
  for (let i = 0; i < 920; i++) {
    const x = (rand() - 0.5) * 7,
      z = 4 - rand() * 21,
      s = 0.008 + rand() * 0.028;
    stones.push([i % 2 ? '#d8c5a2' : '#9f7351', [x, 0.005, z], [s, s * 0.38, s * 0.78], [0, rand() * 6, 0]]);
  }
  const pebbles = city ? null : scatter(root, stone, stones, false);
  if (!city && !coast)
    for (let i = 0; i < 3900; i++) {
      const x = (rand() < 0.5 ? -1 : 1) * (1.18 + rand() * 3.6),
        z = 4 - rand() * 19,
        h = 0.045 + rand() * 0.14;
      grass.push([
        ['#4b9f25', '#c0db41', '#65c334'][i % 3],
        [x, h * 0.44, z],
        [0.025, h, 0.022],
        [rand() * 0.6, rand() * 6, rand() - 0.5],
      ]);
      if (i % 24 === 0) buds.push([i % 48 ? '#ffc91f' : '#fff4c9', [x, h, z], [0.044, 0.026, 0.044]]);
    }
  const blades = scatter(root, new T.ConeGeometry(1, 1, 3), grass, false);
  const flowers = scatter(root, stone, buds, false);
  for (const sign of [-1, 1])
    for (let i = 0; i < 14; i++) {
      const z = 2 - i * 2.52;
      if (city || village) {
        const x = sign * (3.8 + rand()),
          h = city ? 3 + rand() * 8 : 1.9;
        const wall = box(
          root,
          ['#ebbb76', '#cb6649', '#73b0b6', '#f8e9c5'][i % 4],
          [x, h / 2, z],
          [2.4, h, 2.36],
        );
        if (z >= 0) blockers.push(wall);
        if (village)
          shape(root, new T.ConeGeometry(2, 1.3, 4), '#ad4b29', [x, h + 0.63, z], [1, 1, 1]).rotation.y =
            0.785;
        for (let j = 1; j < h; j += 1.2)
          for (const d of [-0.58, 0.58])
            box(root, j === 1 ? '#3b5266' : '#7cb3d1', [x - sign * 1.23, j, z + d], [0.1, 0.59, 0.72]);
        if (city) box(root, '#ffdf86', [0, 0.009, z], [0.07, 0.008, 1]);
        continue;
      }
      if (coast && i > 2) continue;
      const x = sign * (1.98 + rand() * 0.53),
        h = 2.4 + rand() * 1.55;
      trees.push(['#806437', [x, h / 2 - 0.12, z], [0.125, h + 0.25, 0.125]]);
      if (environment === 'forest') {
        for (let j = 0; j < 6; j++)
          groves.push([
            j % 2 ? '#4a902e' : '#246732',
            [x + rand() * 1.4 - 0.7, h + rand() - 0.5, z + rand()],
            [1, 0.98, 1],
          ]);
      } else {
        for (let j = 0; j < 13; j++)
          leaves.push([
            ['#629e13', '#69c322', '#31822c'][j % 3],
            [x, h, z],
            [1.1 + rand() * 0.53, 1, 1.22],
            [0, j * 2.4, rand() * 0.74 - 0.52, 'YXZ'],
          ]);
        for (let j = 0; j < 10; j++)
          fruit.push([
            coast ? '#96531a' : sign > 0 ? '#ffa12a' : '#689b16',
            [x + 0.21 * Math.sin(j * 2.4), h - 0.15 - j * 0.048, z + 0.21 * Math.cos(j * 2.4)],
            [0.103, 0.185, 0.103],
          ]);
      }
    }
  if (village) {
    createDecorativeFence(root, -2, -3, 5, Math.PI / 2);
    createParkBench(root, 2, -2, -1.57);
  }
  if (city) createParkBench(root, -2.1, -2, 1.57);
  scatter(root, trunk, trees);
  scatter(root, stone, groves);
  scatter(root, ball, fruit);
  const crowns = scatter(root, frond(), leaves);
  let water;
  if (coast) water = box(root, '#1499bd', [0, 0.02, -19], [58, 0.04, 29]);
  return {
    root,
    blockers,
    indoor,
    update(t, section = false) {
      if (pebbles) pebbles.visible = !section;
      flowers.visible = blades.visible = !section;
      sky.update(t);
      crowns.position.x = 0.039 * Math.sin(t * 1.6);
      blades.position.x = 0.015 * Math.sin(t * 3.8);
      if (water) water.position.z = -19 + Math.sin(t * 1.8) * 0.6;
    },
  };
}
