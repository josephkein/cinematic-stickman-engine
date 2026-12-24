// pmndrs "postprocessing" chain (?pp=1, default): real bokeh depth of field (sprites respect their alpha), mipmap bloom,
// SMAA, and the studio grade (ACES + exposure, warm/purple grade, sun rays, vignette, grain) as one custom Effect.
// Returns adapters with the same names main.js used for the three/examples chain (grade.uniforms, bloomPass, bokeh).
import * as THREE from 'three';
import {AOPass, InkPass, LensBlur, GradeEffect as StyxGrade, ColourEffect, LOOK_PREM, LOOK_GRADE, LOOK_COLOUR, LOOK_BLOOM, LOOK_BLACK, noInkFallback} from './styx/local/kit.mjs';
import {updateStyxCharacters} from './styx/characters.mjs';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, Effect, BlendFunction } from 'postprocessing';

export function makePost({ renderer, scene, camera, W, H, RAYS_GLSL, vignette = true, grain = .03, litCharacters = false, sceneInk = true }) {
  const exposure = renderer.toneMappingExposure;
  renderer.toneMapping = THREE.NoToneMapping;   // tone mapping happens in the grade effect (HDR buffer before it)
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new AOPass(camera, {
    ...LOOK_PREM.ao, radius: .65, strength: .48, bias: .004,
  });
  const ink = new InkPass(scene, camera);
  ink.set(LOOK_PREM.ink);
  const lens = new LensBlur({maxCoC:18,nearScale:1.1});
  lens.cInf = 0;
  const bloomE = new BloomEffect({mipmapBlur:true, intensity:LOOK_BLOOM.intensity,
    luminanceThreshold:LOOK_BLOOM.threshold, luminanceSmoothing:LOOK_BLOOM.smoothing, radius:LOOK_BLOOM.radius});
  const gradePreset = tod => {
    const preset = LOOK_GRADE[tod];
    return vignette ? preset : { ...preset, vig: [0, preset.vig[1]] };
  };
  const styxGrade = new StyxGrade(gradePreset('day'), .72);
  styxGrade.black = LOOK_BLACK;
  const colour = LOOK_COLOUR ? new ColourEffect(LOOK_COLOUR.day) : null;
  composer.addPass(ao);
  if (sceneInk) composer.addPass(ink);
  const lensPre = new EffectPass(camera,lens.pre);
  composer.addPass(lensPre);
  const lensMain = new EffectPass(camera,lens.main);
  composer.addPass(lensMain);
  const U = new Map(Object.entries({ uTime: 0, uFade: 0, uExp: 1, uTeal: 0, uWarm: 0, uCon: 1, uSat: 1, uVig: 1, uGrain: grain, uLift: new THREE.Vector3(), uSun: new THREE.Vector2(0.5, 1.2), uRays: 0,
    uShTint: new THREE.Vector3(0.82, 0.98, 1.12), uMul: new THREE.Vector3(1, 1, 1), uRes: new THREE.Vector2(W, H) }).map(([k, v]) => [k, new THREE.Uniform(v)]));
  const frag = `uniform float uTime, uFade, uExp, uTeal, uWarm, uCon, uSat, uVig, uGrain, uRays; uniform vec3 uLift, uMul, uShTint; uniform vec2 uSun, uRes;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
    vec3 toS(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
    vec3 toL(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    vec3 rays(vec2 uv){ vec2 d = (uv - uSun) / 40.0; vec2 p = uv; float il = 1.0; vec3 acc = vec3(0.0);
      for (int i = 0; i < 40; i++){ p -= d; vec3 s = toS(aces(texture2D(inputBuffer, clamp(p, 0.001, 0.999)).rgb * uExp)); float b = max(0.0, dot(s, vec3(0.3,0.59,0.11)) - 0.72); acc += s * b * il; il *= 0.955; }
      return acc * 0.09 * uRays; }
    void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
      vec3 c = toS(aces(inputColor.rgb * uExp)); if (uRays > 0.0) c += rays(uv) * vec3(1.0, 0.86, 0.6);
      float l = dot(c, vec3(0.299,0.587,0.114));
      c = mix(c, c * uShTint, (1.0 - l) * uTeal); c = mix(c, c * vec3(1.14, 1.0, 0.82), l * uWarm);
      c = (c - 0.5) * uCon + 0.5; c = mix(vec3(dot(c, vec3(0.299,0.587,0.114))), c, uSat);
      float v = smoothstep(1.05, 0.3, length((uv - 0.5) * vec2(1.0, 1.25))); c *= mix(uVig, 1.0, v);
      c = c * 0.95 * uMul + uLift;
      if (uGrain > 0.0) c += (h(uv * uRes + uTime * 60.0) - 0.5) * uGrain;
      c *= 1.0 - uFade;
      outputColor = vec4(toL(clamp(c, 0.0, 1.0)), inputColor.a); }`;
  class GradeEffect extends Effect { constructor() { super('GradeEffect', frag, { blendFunction: BlendFunction.NORMAL, uniforms: U }); } }
  const gradeE = new GradeEffect();
  composer.addPass(new EffectPass(camera, bloomE, gradeE));
  composer.addPass(new EffectPass(camera, styxGrade, ...(colour ? [colour] : [])));
  composer.addPass(new EffectPass(camera,new SMAAEffect({preset:SMAAPreset.HIGH})));
  const uniforms=Object.fromEntries(U);
  const grade={uniforms};
  const bloomPass={
    set strength(value){bloomE.intensity=value*1.1;},
    set radius(value){bloomE.mipmapBlurPass.radius=Math.min(.9,.4+value*.4);},
    set threshold(value){bloomE.luminanceMaterial.threshold=Math.min(1.5,value*1.05);},
  };
  let focusEnabled=false, aperture=.01;
  const bokeh={
    get enabled(){return focusEnabled;},
    set enabled(value){focusEnabled=Boolean(value);},
    uniforms:{
      focus:{set value(value){lens.focus=Math.max(.3,value);}},
      aperture:{set value(value){aperture=Math.max(0,value);}},
      maxblur:{set value(_value){}},
    },
  };
  const tunedShadows = new WeakSet();
  function render(seconds=uniforms.uTime.value) {
    uniforms.uTime.value=seconds;
    // Tune each shadow map once, including lights added by an episode after setup.
    scene.traverse(light => {
      if (!light.isLight || !light.castShadow || !light.shadow || tunedShadows.has(light.shadow)) return;
      light.shadow.intensity *= .62;
      light.shadow.radius = Math.max(2.3, light.shadow.radius);
      tunedShadows.add(light.shadow);
    });
    const tod=uniforms.uWarm.value>.17?'golden':'day';
    updateStyxCharacters(scene,camera,seconds,tod,Math.min(.8,uniforms.uTeal.value*.45),{litCharacters});
    if (sceneInk) noInkFallback(scene);
    if (colour && LOOK_COLOUR) colour.set(LOOK_COLOUR[tod]);
    styxGrade.set(gradePreset(tod));
    ao.set({focus:lens.focus});
    lens.cInf=focusEnabled?Math.min(14,aperture*520):0;
    lensPre.enabled=focusEnabled;
    lensMain.enabled=focusEnabled;
    uniforms.uExp.value=renderer.toneMappingExposure || exposure;
    composer.render();
  }
  // The shared compositor already provides Styx ambient occlusion.
  const addAO=async (_options={})=>ao;
  return {composer,grade,bloomPass,bokeh,render,addAO};
}

/** Existing episode entry points use this to keep their cameras and environment lighting. */
export function makeEpisodePost(renderer,scene,camera,{vignette=true,grain,litCharacters=true,bloom,sceneInk=true}={}) {
  const size=renderer.getDrawingBufferSize(new THREE.Vector2());
  const post=makePost({renderer,scene,camera,W:size.x,H:size.y,vignette,grain,litCharacters,sceneInk});
  post.grade.uniforms.uVig.value=vignette ? .86 : 1;
  post.grade.uniforms.uSat.value=1.02;
  if (Number.isFinite(bloom)) {
    post.bloomPass.strength = bloom;
    if (bloom <= 0.08) post.bloomPass.threshold = 1.45;
  }
  return post;
}
