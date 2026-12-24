import * as T from 'three';

// The petiole supports a fan of deeply divided lobes. Midribs and scalloped
// margins are actual folds, so the canopy casts a broken silhouette.
export function compoundLeaf(kind = 'papaya', detail = true) {
  const xyz = [],
    rgb = [],
    index = [];
  function put(x, y, z, r, g, b) {
    xyz.push(x, y, z);
    rgb.push(r, g, b);
  }
  const palm = kind === 'palm',
    oak = kind === 'forest';
  const base = palm ? 0.06 : 0.39,
    rise = (x) => 0.24 * Math.sin(3.5 * x) - 0.085 * x * x;
  for (let j = 0; j <= 8; j++) {
    const x = ((palm ? 1.14 : base + 0.015) * j) / 8,
      r = 0.012 - (0.009 * j) / 8;
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5,
        n = xyz.length / 3;
      put(x, rise(x) + r * Math.sin(a), r * Math.cos(a), 0.92, 1, 0.48);
      if (j && i) index.push(n - 6, n - 1, n, n - 6, n, n - 5);
    }
  }
  const count = palm ? 15 : oak ? 3 : 4,
    steps = detail ? 10 : 4;
  for (let l = -count; l <= count; l++) {
    const s = palm ? 0.18 + (0.92 * Math.abs(l)) / count : base;
    const angle = palm ? Math.sign(l) * 1.14 : l * (oak ? 0.39 : 0.47);
    const length = palm
      ? 0.33 - (0.16 * Math.abs(l)) / count
      : (oak ? 0.69 : 0.75) * (1 - 0.61 * Math.pow(Math.abs(l / count), 1.32));
    const span = palm ? 0.044 : oak ? 0.14 : 0.121;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        width = span * Math.pow(Math.sin(Math.PI * t), 0.7) * (j % 2 && detail && !palm ? 0.75 : 1);
      for (const k of [-1, 0, 1]) {
        const x = s + length * t * Math.cos(angle) - k * width * Math.sin(angle);
        const z = length * t * Math.sin(angle) + k * width * Math.cos(angle);
        const y = rise(x) - 0.26 * z * z - 0.36 * width * Math.abs(k) + 0.017 * Math.sin(z * 38 + x * 9) * t;
        const n = xyz.length / 3,
          f = (k === 0 ? 1.24 : 0.72) * (0.8 + 0.34 * t);
        put(x, y, z, f, f, 0.8 * f);
        if (k !== -1 && j) index.push(n - 4, n - 1, n, n - 4, n, n - 3);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function foliage(color = '#ffffff', instanced = false) {
  const m = new T.MeshStandardMaterial({ color, vertexColors: true, side: T.DoubleSide, roughness: 0.65 });
  m.userData.wind = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.breeze = m.userData.wind;
    s.vertexShader =
      'uniform float breeze;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    float phase=0.;
    #ifdef USE_INSTANCING
      phase=instanceMatrix[3].x*1.8+instanceMatrix[3].z;
    #endif
    transformed.y+=position.x*position.x*.021*sin(breeze*1.84+phase+position.x*3.);
   `,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
     outgoingLight+=diffuseColor.rgb*vec3(.12,.15,.08)*(gl_FrontFacing?.44:1.);
     #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => (instanced ? 'fronds-rows' : 'fronds-hero');
  return m;
}

export function papaya(segments = 24) {
  const g = new T.SphereGeometry(1, segments, Math.floor(segments * 0.75));
  const p = g.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.atan2(z, x);
    const r = (1 - 0.22 * y + 0.023 * Math.cos(5 * a)) * (1 - 0.13 * Math.pow(y, 2));
    p.setXYZ(i, x * r + 0.105 * y * y, y, z * r);
    const l = 1 - 0.13 * y;
    colors.push(l, 1 + 0.47 * y, 0.56 + 0.2 * y);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export function skin(seed) {
  const bytes = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    const n = seed(),
      v = n > 0.986 ? 118 : 230 + 24 * n;
    bytes.set([v, v, v, 255], i);
  }
  const map = new T.DataTexture(bytes, 128, 128);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.002,
    roughness: 0.41,
    vertexColors: true,
  });
}

export function grassTuft() {
  const v = [],
    col = [],
    idx = [];
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a);
    for (let i = 0; i < 4; i++) {
      const t = i / 3,
        l = 0.018 + 0.008 * j + t * t * 0.073,
        h = t * (0.09 + 0.055 * Math.cos(j));
      const w = 0.009 * (1 - t);
      const n = v.length / 3;
      v.push(dx * l - w * dz, h, dz * l + w * dx, dx * l + w * dz, h, dz * l - w * dx);
      const f = 0.25 + 0.95 * t;
      col.push(f, f, f, f * 0.8, f * 0.84, f * 0.78);
      if (i) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
