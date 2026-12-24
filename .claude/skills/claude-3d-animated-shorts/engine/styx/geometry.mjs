import * as T from 'three';
export function randomStream(seed) {
  let value = seed >>> 0;
  return () => (value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export const cube = new T.BoxGeometry(),
  stone = new T.IcosahedronGeometry(1, 0);
export const ball = new T.SphereGeometry(1, 12, 9),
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
export function scatter(parent, geometry, items, shadows = true, material = null) {
  const mesh = new T.InstancedMesh(
    geometry,
    material ?? new T.MeshStandardMaterial({ side: T.DoubleSide }),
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
