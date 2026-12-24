import * as T from 'three';
import { scatter, shape, cube, stone, trunk } from './geometry.mjs';
import { createParkBench, createDecorativeFence } from './environment.mjs';
import { pbr, trailMaterial } from './landscape-maps.mjs';
import { compoundLeaf, foliage, grassTuft, papaya } from './botany.mjs';
import { GRASS, FERN } from '../production/landscape-spec.mjs';
const { smoothstep, clamp } = T.MathUtils;
const tau = 2 * Math.PI;
const wave = (x, z) => Math.sin(2.37 * x + 0.76 * z) * Math.cos(1.91 * z - 0.86 * x);
const noise = (x, z) => wave(x, z) + 0.41 * wave(3.2 * x, 3.2 * z) + 0.18 * wave(9 * x, 9 * z);

// The staging area stays level for the feet and the ladder. The orchard track
// narrows off-centre, leaving different amounts of each verge in view.
export function bank(x, z) {
  const center = -0.34 + 0.44 * Math.sin(0.32 * z) + 0.16 * Math.sin(0.68 * z);
  return smoothstep(Math.abs(x - center) + 0.11 * noise(x * 1.27, z * 1.45), 0.74, 1.21);
}
export function heightAt(x, z) {
  const fade = smoothstep(Math.hypot(x * 0.75, z), 1.15, 2.3);
  const shoulder = bank(x, z);
  return (
    -0.006 +
    fade * (0.018 * noise(x, z) + shoulder * (0.095 + 0.072 * noise(0.42 * x, 0.42 * z))) +
    0.082 * Math.exp(-((x - 0.61) ** 2 + (z + 0.12) ** 2) * 8)
  );
}

function ridge(root, rand, offset, height, color) {
  const g = new T.PlaneGeometry(122, 24, 180, 28);
  g.rotateX(-Math.PI / 2);
  const a = g.attributes.position,
    colors = [];
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      z = a.getZ(i),
      u = Math.max(0, 1 - Math.abs(z) / 12);
    const face = 0.59 + 0.18 * Math.cos(x * 0.39 + offset) + 0.22 * noise(x * 0.13, z * 0.096);
    const y = height * u ** 1.3 * (0.23 + face * 0.63) + 0.9 * noise(x * 0.7, z * 0.73) * u - 1;
    a.setY(i, y);
    const tone = 0.58 + 0.53 * u + rand() * 0.13;
    colors.push(tone, tone, tone);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ color, roughness: 1, vertexColors: true, flatShading: false });
  shape(root, g, mat, [0, 0, offset], [1, 1, 1], false);
}

function land(root, env, maps, wet) {
  const coast = env === 'beach',
    city = env === 'city';
  const g = new T.PlaneGeometry(22, 42, 144, 242);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -14);
  const p = g.attributes.position,
    uv = g.attributes.uv,
    blend = [],
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const y = city
      ? -0.006
      : coast
        ? -0.005 + Math.min(0, z + 2.75) * 0.146 + 0.02 * noise(x, z) * smoothstep(-z, 1, 3)
        : heightAt(x, z);
    p.setY(i, y);
    uv.setXY(i, x * 0.4 + 0.034 * wave(x, z), -z * 0.4 + 0.032 * wave(z, x));
    const n =
      0.92 + 0.09 * noise(0.45 * x, 0.45 * z) - 0.3 * Math.exp(-((x - 0.61) ** 2 + (z + 0.12) ** 2) * 4);
    colors.push(n, n, n);
    blend.push(bank(x, z));
  }
  g.setAttribute('edge', new T.Float32BufferAttribute(blend, 1));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = coast
    ? pbr(maps, 'coast_sand_01', '#ffe5c4')
    : city
      ? pbr(maps, 'asphalt_02')
      : trailMaterial(maps, env === 'forest' ? 'forest_ground_04' : 'grass_ground', wet);
  return shape(root, g, m, [0, 0, 0], [1, 1, 1], false);
}

function undergrowth(root, rand, models, coast) {
  const gravel = [],
    blades = [],
    blossoms = [],
    stems = [],
    fernRows = [[], []],
    sprigs = [[], [], []];
  for (let i = 0; i < 1100; i++) {
    const x = rand() * 7 - 3.5,
      z = 3 - rand() * (coast ? 6 : 24);
    const size = (0.005 + 0.038 * rand() ** 2) * (1 + 2 * bank(x, z));
    if (Math.abs(x) < 0.31 && Math.abs(z) < 0.25) continue;
    gravel.push([
      ['#be9668', '#645842', '#d9c6a3', '#826945'][i % 4],
      [x, coast ? -0.003 : heightAt(x, z), z],
      [size, size * 0.51, size * 0.81],
      [0, rand() * tau, 0],
    ]);
  }
  scatter(root, stone, gravel, false);
  if (coast) return;
  for (let i = 0; i < 7400; i++) {
    const x = (rand() - 0.5) * 8.8,
      z = 3.2 - 24 * rand() ** 1.6;
    const edge = bank(x, z);
    if (edge < 0.24 || (Math.abs(x) < 0.69 && Math.abs(z) < 1.2)) continue;
    const y = heightAt(x, z) - 0.008,
      s = (0.43 + rand() * 1.35) * (0.42 + 0.58 * edge);
    const color = ['#708e3d', '#8ca548', '#416834', '#999f50', '#4f8231'][i % 5];
    const a = rand() * tau;
    blades.push([color, [x, y, z], [s, s, s], [0, a, 0]]);
    if (i % 3 === 0 && z > -8)
      sprigs[(i / 3) % 3].push(['#d8ffaf', [x, y, z], [1.6 * s, 1.7 * s, 1.6 * s], [0, a, 0]]);
    if (i % 43 === 0 && edge > 0.8 && Math.abs(x) > 1.14 && z > -8) {
      const k = 0.32 + rand() * 0.73;
      fernRows[i % 2].push(['#d9ffaf', [x, y, z], [k, k, k], [0, a, 0]]);
    }
    if (i % 42 === 0 && z > -9) {
      const h = 0.11 + 0.055 * s;
      stems.push(['#567534', [x, y + h / 2, z], [0.002, h, 0.002]]);
      for (let j = 0; j < 5; j++) {
        const b = (j * tau) / 5;
        blossoms.push([
          i % 4 ? '#fff0c2' : '#ff9c22',
          [x + 0.019 * Math.cos(b), y + h, z + 0.019 * Math.sin(b)],
          [0.018, 0.011, 0.018],
        ]);
      }
      blossoms.push(['#ffad00', [x, y + h + 0.007, z], [0.016, 0.015, 0.016]]);
    }
  }
  const grass = scatter(
    root,
    grassTuft(),
    blades,
    false,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.83 }),
  );
  const wind = { value: 0 };
  grass.material.onBeforeCompile = (s) => {
    s.uniforms.time = wind;
    s.vertexShader =
      'uniform float time;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   transformed.x+=position.y*position.y*1.36*sin(2.2*time+instanceMatrix[3].z*1.6+instanceMatrix[3].x);`,
      );
  };
  scatter(root, trunk, stems, false);
  scatter(root, stone, blossoms, false);
  for (const [key, rows, indices] of [
    [GRASS, sprigs, [4, 6, 8]],
    [FERN, fernRows, [0, 2]],
  ]) {
    rows.forEach((poses, i) => {
      const part = models[key][indices[i]];
      scatter(root, part.geometry, poses, key === FERN, part.material);
    });
  }
  return wind;
}

function trees(root, rand, env, maps) {
  const forest = env === 'forest',
    coast = env === 'beach',
    kind = coast ? 'palm' : forest ? 'forest' : 'papaya';
  const poles = [],
    crowns = [],
    farLeaves = [],
    fruit = [],
    grove = [];
  for (const sign of [-1, 1])
    for (let lane = 0; lane < 3; lane++)
      for (let i = 0; i < (coast ? 2 : 13); i++) {
        const z = coast ? 1.5 - 3.4 * i : 1.65 - 2.63 * i - rand() * 0.7;
        const x = sign * (1.76 + lane * 2.2 + rand() * 0.51);
        const h = forest ? 3 + rand() * 3.8 : 2.29 + rand() * 1.32;
        const r = forest ? 0.19 : 0.102 + rand() * 0.05;
        const y = coast ? 0 : heightAt(x, z);
        poles.push(['#bfb68d', [x, h * 0.5 + y - 0.07, z], [r, h + 0.16, r]]);
        const near = z > -10 && lane === 0;
        const count = near ? 15 : 8;
        for (let j = 0; j < count; j++) {
          const angle = j * 2.4 + sign * 0.5;
          const scale = (forest ? 1.85 : coast ? 1.65 : 1.07) + rand() * 0.42;
          (near ? crowns : farLeaves).push([
            ['#689441', '#46713c', '#315a32', '#899342'][j % 4],
            [x, y + h - 0.04, z],
            [scale, scale, scale],
            [0, angle, -0.55 + (1.12 * j) / count, 'YXZ'],
          ]);
        }
        if (forest || coast) continue;
        for (let j = 0; j < (near ? 13 : 8); j++) {
          const a = j * 2.4,
            s = 0.085 + rand() * 0.047;
          fruit.push([
            sign > 0 ? ['#ed8c0b', '#ffb716', '#ff9300'][j % 3] : '#76a51f',
            [x + 0.211 * Math.sin(a), y + h - 0.12 - j * 0.047, z + 0.211 * Math.cos(a)],
            [s, 1.73 * s, s],
            [0, a, 0],
          ]);
        }
      }
  if (!coast)
    for (let i = 0; i < 340; i++) {
      const far = i % 4 === 0;
      const x = far ? rand() * 34 - 17 : (i % 2 ? 1 : -1) * (5.2 + rand() * 6.5);
      const z = far ? -29 - rand() * 5 : -rand() * 28;
      const s = 1 + rand() * 2.4;
      grove.push([['#265e22', '#397928', '#47842c', '#184f28'][i % 4], [x, rand() * s, z], [s, s * 1.27, s]]);
    }
  scatter(root, trunk, poles, true, pbr(maps, coast ? 'palm_bark' : 'tree_bark_03', '#ffffff', 1, 3));
  if (grove.length) scatter(root, new T.IcosahedronGeometry(1, 1), grove, false);
  if (fruit.length)
    scatter(
      root,
      papaya(10),
      fruit,
      true,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.51 }),
    );
  const material = foliage('#ffffff', true);
  scatter(root, compoundLeaf(kind), crowns, true, material);
  if (farLeaves.length) scatter(root, compoundLeaf(kind, false), farLeaves, false, material);
  return material;
}

function waterfront(root) {
  const g = new T.PlaneGeometry(110, 65, 170, 120);
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.18, -36.3);
  const m = new T.MeshPhysicalMaterial({
    color: '#078f9e',
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.68,
  });
  const time = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.seaTime = time;
    s.vertexShader =
      'uniform float seaTime;varying vec3 coast;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    float phase=position.z*2.6-seaTime*2.1+sin(position.x*1.7)*.26;
    transformed.y+=.048*sin(phase)+.017*cos(position.x*2.1+phase*1.3);
    coast=transformed;`,
      );
    s.fragmentShader =
      'uniform float seaTime; varying vec3 coast;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
    normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    normal.x+=.11*sin(coast.x*31.+coast.z*12.+seaTime);
    normal=normalize(normal);`,
        )
        .replace(
          '#include <color_fragment>',
          `
    float breaker=smoothstep(-5.3,-3.5,coast.z+.22*sin(coast.x*3.+seaTime));
    float foam=smoothstep(.022,.064,coast.y+.18+.014*sin(58.*coast.x+26.*coast.z));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.98,1.),breaker*foam);
    diffuseColor.rgb*=.58+.42*smoothstep(-24.,-6.,coast.z);`,
        );
  };
  shape(root, g, m, [0, 0, 0], [1, 1, 1], false);
  return time;
}

function buildings(root, rand, city, maps, blockers) {
  const glass = new T.MeshStandardMaterial({ color: '#426079', metalness: 0.7, roughness: 0.17 });
  const wall = pbr(maps, 'brick_wall_001', '#ffffff', 1, city ? 3 : 1);
  const roof = city ? null : pbr(maps, 'clay_roof_tiles', '#ffffff', 2, 1);
  const wood = city ? '#343c44' : pbr(maps, 'old_wood_floor', '#bb9066');
  const trim = [],
    windows = [],
    doors = [],
    blocks = [],
    gables = [],
    roofs = [];
  const plaster = ['#f6e4c5', '#a8c9be', '#e7a778', '#bbc6cc', '#d9c3ac'];
  const timber = ['#456259', '#83523a', '#464c65', '#764134', '#4c3625'];
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const style = (i * 3 + side + 1) % 5;
      const x = side * (city ? 3.72 : 4.08 + rand() * 0.93),
        z = city ? 1.8 - i * 3.8 : 1.6 - i * 4.6 + side * 0.79 + rand() * 0.55,
        h = city ? 3 + Math.floor(rand() * 4) * 1.65 : 2.14 + rand() * 0.42 + (style === 2 ? 1.65 : 0);
      const frame = timber[style],
        paint = plaster[style];
      const inner = x - side * 1.4;
      blocks.push([paint, [x, h / 2 - 0.09, z], [2.8, h + 0.2, 3.21]]);
      if (city) {
        trim.push(['#c6bdb2', [x - side * 1.63, 0.058, z], [0.88, 0.14, 3.79]]);
        if (side === 1) trim.push(['#fce19a', [0, 0.002, z], [0.063, 0.009, 1.7]]);
      } else {
        const tile = ['#ead6bd', '#835d49', '#595f68', '#f6b289', '#c5ad99'][style];
        gables.push([paint, [x, h - 0.04, z], [2.8, 0.81, 3.21]]);
        if (style !== 1) {
          // Timber porch with a sloping canopy and two supports.
          const width = style === 2 ? 2.87 : 1.24;
          trim.push([frame, [inner - side * 0.44, 1.95, z], [1.04, 0.083, width], [0, 0, side * 0.2]]);
          for (const end of [-1, 1])
            trim.push([
              frame,
              [inner - side * 0.83, 0.89, z + end * (width * 0.5 - 0.08)],
              [0.057, 1.8, 0.057],
            ]);
        }
        for (const dir of [-1, 1])
          roofs.push([tile, [x + dir * 0.86, h + 0.34, z], [2.05, 0.128, 3.72], [0, 0, -dir * 0.51]]);
        trim.push(['#d7bc94', [inner - side * 0.42, 0.13, z], [1, 0.26, 2.9]]);
      }
      doors.push(['#ffffff', [inner - side * 0.06, 0.82, z], [0.12, 1.64, 0.69]]);
      for (let y = 1.02; y < h - 0.18; y += 1.65) {
        trim.push([paint, [inner - side * 0.065, y + 0.59, z], [0.19, 0.085, 3.28]]);
        for (const d of [-1, 1]) {
          trim.push([frame, [inner - side * 0.072, y, z + d], [0.092, 0.96, 0.81]]);
          windows.push(['#ffffff', [inner - side * 0.134, y, z + d], [0.05, 0.79, 0.67]]);
          trim.push([paint, [inner - side * 0.18, y, z + d], [0.048, 0.81, 0.045]]);
        }
      }
    }
  blockers.push(scatter(root, cube, blocks, true, wall));
  scatter(root, cube, trim);
  scatter(root, cube, windows, true, glass);
  scatter(
    root,
    cube,
    doors,
    true,
    typeof wood === 'string' ? new T.MeshStandardMaterial({ color: wood }) : wood,
  );
  if (roofs.length) {
    scatter(root, cube, roofs, true, roof);
    const triangle = new T.Shape();
    triangle.moveTo(-0.5, 0);
    triangle.lineTo(0.5, 0);
    triangle.lineTo(0, 1);
    triangle.closePath();
    const end = new T.ExtrudeGeometry(triangle, { depth: 1, bevelEnabled: false });
    end.translate(0, 0, -0.5);
    scatter(root, end, gables, true, wall);
  }
  if (!city) createDecorativeFence(root, -2.1, -2.4, 5, Math.PI / 2);
  createParkBench(root, city ? 2.04 : 1.91, -2.45, -Math.PI / 2);
}

export function buildLandscape(root, env, rand, { maps, models }) {
  const blockers = [],
    wet = { value: 0 };
  const coast = env === 'beach',
    city = env === 'city';
  if (!coast) {
    ridge(root, rand, -44, 15, '#4f8583');
    ridge(root, rand, -32, 8, '#3f7b51');
  }
  const floor = land(root, env, maps, wet);
  const loose = new T.Group();
  root.add(loose);
  const wind = city ? null : undergrowth(loose, rand, models, coast);
  const canopy = city || env === 'village' ? null : trees(root, rand, env, maps);
  if (city || env === 'village') buildings(root, rand, city, maps, blockers);
  const ocean = coast ? waterfront(root) : null;
  return {
    root,
    blockers,
    indoor: false,
    update(t, section = false, rain = 0) {
      loose.visible = floor.visible = !section;
      if (canopy?.userData.wind) canopy.userData.wind.value = t;
      if (wind) wind.value = t;
      if (ocean) ocean.value = t;
      if (floor.material.userData.clock) floor.material.userData.clock.value = t;
      wet.value = clamp(rain, 0, 1);
    },
  };
}
