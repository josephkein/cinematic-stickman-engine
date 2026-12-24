import * as T from 'three';
import { ball } from './geometry.mjs';
import { compoundLeaf, foliage, papaya, skin } from './botany.mjs';
import { pbr } from './landscape-maps.mjs';
import { box, oval, shape, frond, surface, randomStream } from './scenery.mjs';

export const ease = (x) => T.MathUtils.smoothstep(x, 0, 1);
export function fallingHeight(height, time, gravity = 9.81) {
  return Math.max(0, height - 0.5 * gravity * Math.max(0, time) ** 2);
}

// Solve in the actual card plane after the native pose, preserving shoulder and hip transforms.
export function pinLimb(visual, name, goal) {
  if (!['leftHand', 'rightHand', 'leftFoot', 'rightFoot'].includes(name))
    throw Error('Unknown contact ' + name);
  const end = visual.getObjectByName(name);
  if (!end) throw Error('Missing limb ' + name);
  const lower = end.parent,
    upper = lower.parent;
  const point = upper.parent.worldToLocal(new T.Vector3(...goal)).sub(upper.position);
  const a = Math.abs(lower.position.y),
    b = Math.abs(end.position.y);
  const elbow =
    Math.acos(T.MathUtils.clamp((point.x ** 2 + point.y ** 2 - a * a - b * b) / (2 * a * b), -1, 1)) *
    (name.startsWith('left') ? -1 : 1) *
    (name.endsWith('Foot') ? -1 : 1);
  upper.rotation.z = Math.atan2(point.x, -point.y) - Math.atan2(b * Math.sin(elbow), a + b * Math.cos(elbow));
  lower.rotation.z = elbow;
  if (name.endsWith('Foot')) end.rotation.z = -upper.rotation.z - elbow;
  return end.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(...goal));
}

export function orchardProps(scene, seed, assets = null) {
  const root = new T.Group(),
    tree = new T.Group(),
    ladder = new T.Group(),
    crown = new T.Group();
  scene.add(root);
  root.add(tree, ladder);
  tree.add(crown);
  tree.position.set(0.61, 0, -0.12);
  ladder.position.set(0, 0, -0.061);
  const rand = randomStream(seed);
  const detailed = !!assets?.maps.tree_bark_03;
  const bark = detailed
    ? pbr(assets.maps, 'tree_bark_03', '#aea577', 0.56, 2.4, 0.65)
    : surface('#847143', rand, 2, 0.04);
  const stoneBark = new T.MeshStandardMaterial({ color: '#53472e', roughness: 0.96 });
  const veins = [];
  const fruitMesh = detailed ? papaya() : ball,
    peel = detailed ? skin(randomStream(seed + 42)) : null;
  for (const x of [-0.21, 0.21]) box(ladder, '#995526', [x, 1.15, 0], [0.042, 2.3, 0.044]);
  for (let i = 1; i <= 11; i++) box(ladder, '#e3a14d', [0, i * 0.2, 0.011], [0.45, 0.038, 0.05]);
  const halves = [];
  for (const side of [-1, 1]) {
    const half = new T.Group();
    halves.push(half);
    tree.add(half);
    const shell = new T.CylinderGeometry(
      0.122,
      0.155,
      2.68,
      detailed ? 24 : 16,
      detailed ? 36 : 1,
      false,
      side < 0 ? Math.PI : 0,
      Math.PI,
    );
    if (detailed) {
      const p = shell.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const factor =
          1 +
          0.034 * Math.sin(y * 13) +
          0.022 * Math.sin(6 * Math.atan2(x, z) + y) +
          0.32 * Math.exp(-12 * (y + 1.34));
        p.setXYZ(i, x * factor, y, z * factor);
      }
      shell.computeVertexNormals();
    }
    shape(half, shell, bark, [0, 1.34, 0], [1, 1, 1]);
    box(half, '#f7dc93', [side * 0.004, 1.34, 0], [0.009, 2.67, 0.23]);
    for (let i = 0; i < 11; i++) {
      if (!detailed) {
        oval(half, '#534722', [side * 0.074, 0.2 + i * 0.214, 0.109], [0.029, 0.014, 0.01]);
        continue;
      }
      const y = 0.19 + i * 0.213 + side * 0.043,
        r = 0.153 - 0.012 * y + 0.004 * Math.sin((y - 1.34) * 13);
      const a = side * (0.5 + 0.32 * Math.sin(i * 2.4));
      const scar = oval(half, stoneBark, [r * Math.sin(a), y, r * Math.cos(a)], [0.04, 0.012, 0.009]);
      scar.rotation.set(0, a, 0.16 * side, 'YXZ');
    }
  }
  crown.position.y = 2.64;
  const leaf = detailed ? compoundLeaf() : frond();
  for (let i = 0; i < 18; i++) {
    const m = shape(
      crown,
      leaf,
      detailed ? foliage(['#779742', '#50833a', '#3c6839'][i % 3]) : ['#8fc91b', '#489923', '#287329'][i % 3],
      [0, 0, 0],
      [0.8 + rand() * 0.5, 1, 1.3],
    );
    m.material.side = T.DoubleSide;
    veins.push(m);
    const yaw = i * 2.4;
    m.rotation.set(0, yaw, Math.cos(yaw) < -0.25 ? 0.26 + rand() * 0.35 : (i / 18 - 0.46) * 1.2, 'YXZ');
  }
  const fruits = [];
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4;
    fruits.push(
      shape(
        crown,
        fruitMesh,
        detailed ? peel.clone() : '#f8a916',
        [0.213 * Math.sin(a), -0.12 - j * 0.036, 0.213 * Math.cos(a)],
        [0.102, 0.165, 0.102],
      ),
    );
  }
  const prize = shape(root, fruitMesh, detailed ? peel : '#ffab19', [0.32, 2.0, 0.038], [0.11, 0.18, 0.11]);
  if (detailed) prize.material.color.set('#ffad0a');
  const soil = new T.Group();
  scene.add(soil);
  box(
    soil,
    assets?.maps.farm_soil ? pbr(assets.maps, 'farm_soil', '#f3ccaa', 5, 3) : surface('#995525', rand, 5),
    [0.61, -2.5, -0.45],
    [9, 5, 0.58],
  );
  box(soil, '#59391c', [0.61, -0.055, -0.13], [9, 0.11, 0.04]);
  for (let i = 0; i < 80; i++) {
    const r = 0.011 + 0.046 * rand();
    oval(
      soil,
      i % 2 ? '#dec08a' : '#65432c',
      [rand() * 4 - 1.4, -0.12 - rand() * 2.75, -0.14],
      [r * 1.4, r, r],
    );
  }
  for (let i = 0; i < 85; i++) {
    const blade = shape(
      soil,
      new T.ConeGeometry(0.022, 0.08 + rand() * 0.08, 4),
      '#7cb729',
      [rand() * 3 - 0.9, 0.023, -0.105],
      [1, 1, 1],
      false,
    );
    blade.rotation.z = rand() - 0.5;
  }
  const roots = new T.Group();
  roots.position.set(0.61, 0, -0.05);
  soil.add(roots);
  function branch(a, b, r, depth) {
    const path = new T.CatmullRomCurve3([
      a,
      a
        .clone()
        .lerp(b, 0.45)
        .add(new T.Vector3(rand() * 0.15 - 0.075, 0, 0)),
      b,
    ]);
    shape(roots, new T.TubeGeometry(path, 8, r, 6, false), '#ffe7a5', [0, 0, 0], [1, 1, 1]);
    if (depth)
      for (const side of [-1, 1]) {
        const p = path.getPoint(0.48 + rand() * 0.49);
        branch(
          p,
          p.clone().add(new T.Vector3(side * (0.09 + rand() * 0.21), -0.15 - rand() * 0.21, 0.016)),
          r * 0.57,
          depth - 1,
        );
      }
  }
  for (let i = -3; i <= 3; i++)
    branch(new T.Vector3(0, 0, 0), new T.Vector3(i * 0.23, -0.94 + Math.abs(i) * 0.14, 0.035), 0.021, 2);
  return {
    root,
    ladder,
    tree,
    soil,
    prize,
    update(t, { bend = 0, split = 0, growth = 1, section = false, ripeness = 1, fall = 0 } = {}) {
      soil.visible = section;
      roots.scale.setScalar(0.15 + 0.85 * growth);
      tree.rotation.z = -bend * 1.24;
      halves[0].rotation.z = split * 0.115;
      halves[1].rotation.z = -split * 0.115;
      crown.rotation.z = 0.024 * Math.sin(t * 2);
      crown.scale.setScalar(0.72 + 0.28 * growth);
      for (const leaf of veins) if (leaf.material.userData.wind) leaf.material.userData.wind.value = t;
      for (const [index, f] of fruits.entries()) {
        f.material.color
          .set('#8aa72e')
          .lerp(new T.Color(['#ffa909', '#ff7e00', '#ffc112'][index % 3]), ripeness);
        f.rotation.z = 0.27 * Math.sin(index * 2.4);
      }
      ladder.rotation.z = Math.acos(fallingHeight(2.3, fall) / 2.3);
      prize.position.copy(tree.localToWorld(new T.Vector3(-0.29, 2, 0.158)));
    },
  };
}

export function weather(scene, lights, seed, natural = false) {
  const rand = randomStream(seed),
    group = new T.Group();
  scene.add(group);
  const starts = Array.from({ length: 490 }, () => [rand() * 14 - 7, rand() * 8, rand() * 11 - 7]);
  const geo = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(starts.length * 6), 3);
  geo.setAttribute('position', points);
  const rain = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ color: '#d4edff', transparent: true, opacity: 0.65 }),
  );
  rain.frustumCulled = false;
  group.add(rain);
  // Natural sets shade wet ground directly on the terrain.
  const pools = natural
    ? []
    : Array.from({ length: 8 }, (_, i) =>
        oval(
          group,
          new T.MeshStandardMaterial({ color: '#7196b4', roughness: 0.15 }),
          [Math.sin(i * 4), 0.007, 2 - i * 0.77],
          [0.48, 0.01, 0.27],
        ),
      );
  const motes = Array.from({ length: 19 }, () =>
    oval(scene, rand() > 0.5 ? '#f1cc45' : '#9fcd24', [0, 0, 0], [0.032, 0.009, 0.016]),
  );
  const day = lights.sun.intensity;
  return (t, wet = 0) => {
    lights.sun.intensity = day * (1 - 0.72 * wet);
    scene.fog.density = 0.024 + wet * 0.026;
    group.visible = wet > 0;
    rain.material.opacity = 0.73 * wet;
    for (const p of pools) p.scale.x = 0.48 * wet;
    starts.forEach(([x, y, z], i) => {
      const h = T.MathUtils.euclideanModulo(y - t * 7, 8);
      points.setXYZ(i * 2, x + 0.32 * h, h, z);
      points.setXYZ(i * 2 + 1, x + 0.32 * h + 0.053, h + 0.17, z);
    });
    points.needsUpdate = true;
    motes.forEach((m, i) => {
      m.position.set(
        Math.sin(i * 45 + t * 0.45) * 3,
        (i * 1.6 + 5 - ((t * 0.37) % 5)) % 5,
        Math.cos(i * 18) * 3 - 1,
      );
      m.rotation.z = t * 2 + i;
    });
  };
}
