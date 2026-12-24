import * as T from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SKY, GRASS, FERN, landscapeAssets } from '../production/landscape-spec.mjs';

// Keep the 2K image for the visible sky. Pool the radiance over solid tiles
// for cheap indirect lighting and exclude the solar disc (a separate shadow light).
export function skylight(source) {
  const { data, width, height } = source.image,
    step = 8,
    w = width / step,
    h = height / step;
  const values = new Uint16Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const offset = 4 * (y * w + x);
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let j = 0; j < step; j++)
          for (let i = 0; i < step; i++) {
            const k = ((y * step + j) * width + x * step + i) * 4 + c;
            sum += Math.min(4, T.DataUtils.fromHalfFloat(data[k]));
          }
        values[offset + c] = T.DataUtils.toHalfFloat(sum / step ** 2);
      }
      values[offset + 3] = T.DataUtils.toHalfFloat(1);
    }
  const light = new T.DataTexture(values, w, h, T.RGBAFormat, T.HalfFloatType);
  light.mapping = T.EquirectangularReflectionMapping;
  light.colorSpace = T.LinearSRGBColorSpace;
  light.magFilter = light.minFilter = T.LinearFilter;
  light.flipY = source.flipY;
  light.needsUpdate = true;
  return light;
}

export async function loadLandscape(plan, scene) {
  const maps = {},
    models = {};
  const texture = new T.TextureLoader();
  await Promise.all(
    landscapeAssets(plan).map(async (id) => {
      const dir = './landscape/' + id + '/';
      if (id === SKY) {
        const sky = await new HDRLoader().loadAsync(dir + 'sky.hdr');
        sky.mapping = T.EquirectangularReflectionMapping;
        scene.environment = skylight(sky);
        scene.environmentIntensity = 0.42;
        scene.background = sky;
        scene.backgroundIntensity = 0.86;
        scene.backgroundRotation.y = scene.environmentRotation.y = 1.35;
        return;
      }
      if (id === GRASS || id === FERN) {
        const [model, mask] = await Promise.all([
          new GLTFLoader().loadAsync(dir + id + '.gltf'),
          texture.loadAsync(dir + 'alpha.jpg'),
        ]);
        mask.flipY = false;
        const parts = [];
        model.scene.traverse((o) => {
          if (!o.isMesh) return;
          const mat = o.material;
          mat.alphaMap = mask;
          mat.alphaTest = 0.43;
          mat.side = T.DoubleSide;
          mat.roughness = 0.92;
          mat.emissiveMap = mat.map;
          mat.emissive.setScalar(0.16);
          parts.push(o);
        });
        models[id] = parts;
        return;
      }
      const [map, normalMap, arm] = await Promise.all(
        ['Diffuse', 'nor_gl', 'arm'].map((f) => texture.loadAsync(dir + f + '.jpg')),
      );
      map.colorSpace = T.SRGBColorSpace;
      for (const layer of [map, normalMap, arm]) {
        layer.wrapS = layer.wrapT = T.RepeatWrapping;
        layer.anisotropy = 4;
      }
      maps[id] = { map, normalMap, roughnessMap: arm, aoMap: arm };
    }),
  );
  return { maps, models };
}

export function pbr(maps, id, color = '#ffffff', u = 1, v = 1, relief = 0.72) {
  const tex = maps[id];
  if (!tex) throw Error('Missing surface ' + id);
  const tile = (t) => {
    if (u === 1 && v === 1) return t;
    const copy = t.clone();
    copy.repeat.set(u, v);
    return copy;
  };
  const arm = tile(tex.aoMap);
  return new T.MeshStandardMaterial({
    color,
    map: tile(tex.map),
    normalMap: tile(tex.normalMap),
    normalScale: new T.Vector2(relief, relief),
    roughnessMap: arm,
    aoMap: arm,
    aoMapIntensity: 0.8,
  });
}

// Blend the path into the verge on ONE continuous terrain mesh. All material
// channels use the same mask, so the grass boundary follows the displaced edge.
export function trailMaterial(maps, ground, wet) {
  const clock = { value: 0 };
  const mat = pbr(maps, 'dirt_floor');
  mat.vertexColors = true;
  mat.userData.clock = clock;
  const bank = maps[ground];
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      bankD: { value: bank.map },
      bankN: { value: bank.normalMap },
      bankARM: { value: bank.aoMap },
      rainLevel: wet,
      stormTime: clock,
    });
    s.vertexShader =
      'attribute float edge; varying float verge;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n verge=edge;');
    s.fragmentShader =
      'uniform sampler2D bankD, bankN, bankARM; uniform float rainLevel,stormTime; varying float verge;\n' +
      s.fragmentShader;
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
    vec2 bankUV=vMapUv*1.32;
    vec3 loam=texture2D(map,vMapUv).rgb;
    float mixEdge=smoothstep(.12,.86,verge+loam.g*.42-.12);
    vec3 lawn=texture2D(bankD,bankUV).rgb;
    vec3 packedSoil=mix(texture2D(aoMap,vMapUv).rgb,texture2D(bankARM,bankUV).rgb,mixEdge);
    diffuseColor.rgb*=mix(loam*vec3(1.15,1.05,.94),lawn*${ground === 'grass_ground' ? 'vec3(.87,1.56,.84)' : 'vec3(1.25,1.34,1.08)'},mixEdge);
    // Wet patches follow the dirt texture and vanish at the grass line.
    vec2 p=vMapUv*vec2(7.,4.);
    float basin=.48+.23*sin(p.x+p.y)+.2*cos(p.y*2.1-p.x*.8)+.09*sin(p.x*5.8);
    float pool=rainLevel*(1.-mixEdge)*smoothstep(.65,.83,basin+loam.g*.46);
    diffuseColor.rgb*=(1.0-.32*rainLevel)*(1.-.51*pool);
  `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
    vec3 relief=mix(texture2D(normalMap,vMapUv).rgb,texture2D(bankN,bankUV).rgb,mixEdge)*2.-1.;
    relief.xy*=normalScale;
    if(pool>.001){
      vec2 tile=vMapUv*9.;
      vec2 local=fract(tile)-.5;
      float age=fract(stormTime*1.71+dot(floor(tile),vec2(.27,.73)));
      float radius=length(local);
      float ring=sin(52.*(radius-age*.5))*exp(-200.*pow(abs(radius-.48*age),2.))*(1.-age);
      relief=mix(relief,vec3(.32*local*ring,1.),pool);
    }
    normal=normalize(tbn*normalize(relief));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor=mix(mix(packedSoil.g,.38,rainLevel*.84),.07,pool);',
      )
      .replace(
        '#include <aomap_fragment>',
        'reflectedLight.indirectDiffuse*=mix(1.,packedSoil.r,aoMapIntensity);',
      );
  };
  mat.customProgramCacheKey = () => 'trail-v1-' + ground;
  return mat;
}
