import {applyPortrait} from './portrait.mjs';
import {pinLimb} from './action-stage.mjs';
import * as THREE from 'three';
import {Character, LOOKS, SHAPES, SK, LOOK_LIGHT, setFaceLight, withCardTree} from './local/kit.mjs';
import {applyStyxHands, placeStyxRoot, poseAngles, styxExpression, viewFor} from './styx-motion.mjs';
import {getStyxFaceKey} from './lighting.mjs';

import {registerCharacter} from './cast-registry.mjs';

export const defineStyxCharacter = (id, design) => registerCharacter(LOOKS,SHAPES,id,design);

const cast = new WeakMap();
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const SKELETAL_ONLY_LAYER = 30;
const ATTACHMENT_ANCHORS = new Set(['head', 'leftHand', 'rightHand', 'leftFoot', 'rightFoot']);
const propBindings = new WeakMap();
const litMatCache = new WeakMap();
const alphaDepthCache = new WeakMap();

function isUnderHeadGroup(object) {
  for (let parent = object.parent; parent; parent = parent.parent) {
    if (parent.name === 'head') return true;
  }
  return false;
}

function getLitStyxMaterial(origMat, kind) {
  let bucket = litMatCache.get(origMat);
  if (!bucket) {
    bucket = {};
    litMatCache.set(origMat, bucket);
  }
  if (bucket[kind]) return bucket[kind];
  const mat = new THREE.MeshStandardMaterial({
    map: origMat.map,
    color: origMat.color ? origMat.color.clone() : new THREE.Color('#ffffff'),
    alphaTest: 0.5,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: kind === 'head' ? 0.86 : kind === 'feature' ? 0.90 : 0.82,
    metalness: 0.0,
    envMapIntensity: kind === 'head' ? 0.28 : 0.38,
  });
  if (kind === 'head') {
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        #ifdef USE_MAP
          vec2 styxH = clamp((vMapUv - 0.5) * 2.15, vec2(-0.92), vec2(0.92));
          float styxR2 = min(0.92, dot(styxH, styxH));
          vec3 styxSph = normalize(vec3(styxH.x * 0.95, styxH.y * 0.85, sqrt(max(0.08, 1.0 - styxR2))));
          normal = normalize(mix(normal, styxSph, 0.90));
        #endif`
      );
    };
    mat.customProgramCacheKey = () => 'styx-lit-head-v2';
  } else if (kind === 'body') {
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        #ifdef USE_MAP
          float styxCx = clamp((vMapUv.x - 0.5) * 2.0, -0.90, 0.90);
          float styxCy = clamp((vMapUv.y - 0.5) * 0.45, -0.25, 0.25);
          vec3 styxCyl = normalize(vec3(styxCx * 0.85, styxCy, sqrt(max(0.16, 1.0 - styxCx * styxCx * 0.72))));
          normal = normalize(mix(normal, styxCyl, 0.86));
        #endif`
      );
    };
    mat.customProgramCacheKey = () => 'styx-lit-body-v2';
  } else {
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        #ifdef USE_MAP
          vec2 styxF = clamp((vMapUv - 0.5) * 1.1, vec2(-0.45), vec2(0.45));
          vec3 styxFN = normalize(vec3(styxF.x, styxF.y, 0.90));
          normal = normalize(mix(normal, styxFN, 0.70));
        #endif`
      );
    };
    mat.customProgramCacheKey = () => 'styx-lit-feature-v2';
  }
  bucket[kind] = mat;
  return mat;
}

function getAlphaDepthMaterial(texture) {
  let depth = alphaDepthCache.get(texture);
  if (!depth) {
    depth = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: texture,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    alphaDepthCache.set(texture, depth);
  }
  return depth;
}

/** Upgrade Styx card meshes in a scene or actor slot to physically lit, shadow-responsive PBR materials. */
export function applyLitStyxShaders(root) {
  if (!root || !root.visible) return;
  root.traverse(object => {
    if (!object.isMesh || object.userData.styxProp) return;
    const orig = object.material;
    if (!orig) return;
    if (orig.transparent && !orig.map) {
      object.castShadow = false;
      object.receiveShadow = false;
      return;
    }
    if (!orig.map) return;
    const isHead = Boolean(orig.isMeshLambertMaterial);
    const isFeature = !isHead && isUnderHeadGroup(object);
    const kind = isHead ? 'head' : isFeature ? 'feature' : 'body';
    object.material = getLitStyxMaterial(orig, kind);
    object.receiveShadow = true;
    object.castShadow = !isFeature;
    if (!isFeature) object.customDepthMaterial = getAlphaDepthMaterial(orig.map);
  });
}

function registry(scene) {
  if (!cast.has(scene)) cast.set(scene, new Set());
  return cast.get(scene);
}

function record(scene, options) {
  const slot = new THREE.Group();
  slot.name = 'Styx character';
  scene.add(slot);
  const actor = {slot, cache: {groups: [], meshes: []}, ...options};
  registry(scene).add(actor);
  return actor;
}

export function createStyxActor(scene, person) {
  if (!Object.hasOwn(LOOKS,person.who)) throw new Error('Unknown Styx character: '+person.who);
  const actor = record(scene,{person,attachments:new Map()});
  return {
    state: person,
    get object() { return actor.slot; },
    getAnchor(name,target=new THREE.Vector3()) {
      const anchor=actor.slot.getObjectByName(name);
      if (!anchor) throw new Error('Styx anchor unavailable: '+name);
      return anchor.getWorldPosition(target);
    },
    attachProp(name, prop) {
      if (!ATTACHMENT_ANCHORS.has(name)) throw new RangeError('Unknown Styx attachment anchor: '+name);
      if (!prop?.isObject3D) throw new TypeError('Styx props must be Three.js objects');
      propBindings.get(prop)?.();
      const detach = () => {
        if (propBindings.get(prop)!==detach) return;
        propBindings.delete(prop);
        actor.attachments.delete(prop);
        prop.removeFromParent();
      };
      actor.attachments.set(prop,name);
      propBindings.set(prop,detach);
      return detach;
    },
    dispose() {
      for (const prop of actor.attachments.keys()) propBindings.get(prop)();
      actor.slot.removeFromParent();
      registry(scene).delete(actor);
    },
  };
}

function castLook(opts) {
  if (Object.hasOwn(LOOKS,opts.styxWho)) return opts.styxWho;
  if (opts.details?.includes('polo')) return 'mechanic';
  if (opts.details?.includes('hoodie')) return 'youngman';
  if (opts.hat === 'nonla') return opts.moust ? 'magee' : 'rancher';
  if (opts.moust) return 'banker';
  if (opts.glasses) return 'goldman';
  if (opts.hat === 'cap') return 'paperboy';
  if (opts.details?.includes('tie')) return 'preacher';
  return 'man';
}

function hideMesh(object) {
  if (object.isMesh) {
    for(let parent=object;parent;parent=parent.parent) if(parent.userData.styxProp) return;
    object.visible=false;
    object.layers.set(SKELETAL_ONLY_LAYER);
    object.castShadow = false;
  }
}

export function bindStyxVisual(scene, legacy) {
  legacy.root.traverse(hideMesh);
  for (const item of legacy.dyn) item.mesh?.traverse(hideMesh);
  record(scene,{legacy,person:{who:castLook(legacy.opts),p:[0,0,0]}});
  return legacy;
}

function projectBones(legacy, pose, {view,dir,yaw,S}) {
  const right = new THREE.Vector3(Math.cos(yaw)*dir, 0, -Math.sin(yaw)*dir);
  const coord = name => {
    const bone = legacy.bone(name);
    if (!bone) return null;
    const p = bone.getWorldPosition(new THREE.Vector3());
    return [p.dot(right),p.dot(WORLD_UP)];
  };
  const hips = coord('Hips'), neck = coord('Neck');
  if (hips && neck) {
    const lean = Math.atan2(neck[0]-hips[0],neck[1]-hips[1]);
    pose.lean = Math.max(-1.35,Math.min(1.35,lean));
    pose.tilt = 0;
  }
  pose.hd = THREE.MathUtils.clamp(-legacy.head.rotation.z, -.55,.55);
  pose.turn = THREE.MathUtils.clamp(legacy.head.rotation.y, -.85,.85);
  const leftScreenSign = view === 'side' ? 1 : -1;
  for (const [side, suffix, sign] of [['Left','L',leftScreenSign],['Right','R',1]]) {
    const upper=coord(side+'Arm'), elbow=coord(side+'ForeArm'), hand=coord(side+'Hand');
    if (upper && elbow && hand) {
      const [a,b]=poseAngles(upper,elbow,hand,sign);
      pose['a'+suffix]=[a+pose.lean*sign,b,0];
      const distance=Math.hypot(hand[0]-upper[0],hand[1]-upper[1]);
      pose['st'+suffix]=Math.min(1.13,Math.max(.75,distance/(.415*S)));
      pose['h'+suffix]=Math.abs(a) > 1.1 ? 'open' : 'fist';
    }
    const thigh=coord(side+'UpLeg'), knee=coord(side+'Leg'), ankle=coord(side+'Foot');
    if (thigh && knee && ankle) {
      const [a,b]=poseAngles(thigh,knee,ankle,sign);
      pose['l'+suffix]=[a,b,0,0];
    }
  }
}

export function updateStyxCharacters(scene, camera, seconds, tod='day', mood=0, { litCharacters = false } = {}) {
  const actors=cast.get(scene);
  if (!actors?.size) return;
  camera.layers.enable(3);
  setFaceLight(tod,mood,getStyxFaceKey(scene) ?? new THREE.Vector3(...LOOK_LIGHT[tod].sunOff));
  const frame=Math.round(seconds*30), cameraPosition=camera.getWorldPosition(new THREE.Vector3());
  const diagnostics = new URLSearchParams(globalThis.location?.search).has("styxdebug") ? [] : null;
  for (const actor of actors) {
    let scale=1, overridePose;
    const {legacy, person, slot, cache}=actor;
    let renderPerson=person;
    if (legacy) {
      legacy.root.traverse(hideMesh);
      slot.visible=legacy.root.visible;
      if (!slot.visible) continue;
      legacy.root.updateMatrixWorld(true);
      const position=legacy.root.getWorldPosition(new THREE.Vector3());
      const rootScale=legacy.root.getWorldScale(new THREE.Vector3());
      const facing=legacy.root.getWorldDirection(new THREE.Vector3());
      person.p=position.toArray();
      const cameraYaw=Math.atan2(cameraPosition.x-position.x,cameraPosition.z-position.z);
      Object.assign(person,viewFor(Math.atan2(facing.x,facing.z),cameraYaw));
      person.expr=styxExpression(legacy.styxMood ?? legacy.faceMesh?.material.map?.userData?.styxMood);
      person.act='idle';
      scale=rootScale.x*1.21;
      overridePose=(pose, view)=>projectBones(legacy,pose,view);
    } else {
      if (person.staging) renderPerson={...person,p:placeStyxRoot(person.p,person.staging)};
      overridePose=pose=>{
        // Keep left/right limb references distinct so acts like 'proud' (shared HIP_HAND) still expose rightHand!
        if (pose.aL === pose.aR && Array.isArray(pose.aR)) pose.aR = [...pose.aR];
        if (pose.lL === pose.lR && Array.isArray(pose.lR)) pose.lR = [...pose.lR];
        if (person.hands) applyStyxHands(pose,person.hands);
      };
    }
    if (!slot.parent) scene.add(slot);
    const look=LOOKS[person.who];
    let poseSnapshot;
    const poseInput=diagnostics || look.portrait ? (pose,view)=>{
      overridePose?.(pose,view);
      // No sliding sweat overlay on the otherwise fixed portrait.
      if (look.portrait) pose.sweat=0;
      // Juan's profile lean belongs to his torso. His head stays upright.
      if (look.portrait==='juan' && view.view==='side' && !legacy && !person.sit) {
        pose.lean+=.075;
      }
      poseSnapshot={view,pose};
    } : overridePose;
    const visual=withCardTree(cache,()=>Character({c:renderPerson,f:frame,cam:cameraPosition,vel:actor.velocity,overridePose:poseInput,scale}));
    if (look.portrait) applyPortrait(visual,look,poseSnapshot.view,poseSnapshot.pose,SK,person);
    if (diagnostics) diagnostics.push({who:person.who,p:person.p,meshes:cache.meshes.length,inView:slot.visible,pose:poseSnapshot});
    if (visual.parent!==slot) {
      slot.clear();
      slot.add(visual);
    }
    if (person.contacts) {
      person.contactErrors = Object.fromEntries(Object.entries(person.contacts).map(
        ([name,goal]) => [name,pinLimb(visual,name,goal)]));
    }
    if (litCharacters && person.lit !== false) applyLitStyxShaders(slot);
    for (const [prop,name] of actor.attachments ?? []) {
      const anchor = visual.getObjectByName(name);
      if (anchor) anchor.add(prop);
    }
  }
  if (diagnostics) console.info("Styx cast",JSON.stringify(diagnostics));
}
