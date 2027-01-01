// ---------------------------------------------------------------------------
// The hero — an animated character (the Carve Lanternhill archaeologist,
// CC0 1.0 — see ATTRIBUTION.md) with a torch, a GPU cape and a contact
// shadow. The walker in the loop writes the speed and heading into the shared
// state; updateHero() turns them into a pose and a clip.
// ---------------------------------------------------------------------------

import * as THREE from "three";

// the archaeologist and the cartographer name their clips Idle / Walk / Run;
// the KayKit rigs use Walking_A and Running_A — accept either name
export const CLIP_ALIAS = {
  Idle: ["Idle"],
  Walk: ["Walk", "Walking_A"],
  Run: ["Run", "Running_A"],
  Jump: ["Jump", "Jump_Idle", "Jump_Start"],
  Talk: ["Talk"],
  LookFar: ["LookFar"],
};

// pick the clips the game cares about out of a gltf's animation list, keyed by
// the state the hero should be in. Pure: no mixer, no scene, so it can be
// tested in node.
export function pickClip(animations, aliases = CLIP_ALIAS) {
  const picked = {};
  for (const clip of animations) {
    for (const [key, names] of Object.entries(aliases)) {
      if (names.includes(clip.name)) picked[key] = clip;
    }
  }
  return picked;
}

export function createHero(state, deps) {
  const {
    loader,
    assetBase,
    contactShadow,
    torchPool,
    burstAt,
    skyState,
    getPanelOpen,
    getNearStation,
  } = deps;

let hero = null;
let heroMixer = null;
const heroActions = {};
let heroState = "Idle";
const capeUniforms = { uTime: { value: 0 }, uSpeed: { value: 0 } };
let wasGrounded = true;
let landSquash = 0;
let airTime = 0;

/* a torch the hero carries once the light goes */
const torchGroup = new THREE.Group();
{
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.05, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.85, metalness: 0.3 })
  );
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.05, 0.14, 8),
    new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: new THREE.Color(0xffb347),
      emissiveIntensity: 2.4,
    })
  );
  head.position.y = 0.33;
  torchGroup.add(handle, head);
  torchGroup.position.set(0.36, 1.02, 0.26);
  torchGroup.rotation.x = 0.4;
}
const torchLight = new THREE.SpotLight(0xffd9a0, 0, 30, 0.52, 0.45, 1.1);
torchLight.position.set(0.3, 1.25, 0.3);
torchLight.target.position.set(0.3, -1.1, 7);

loader.load(
  `${assetBase}models/hero.glb`,
  (gltf) => {
    const model = gltf.scene;

    // work out which way the model faces from where the visor sits
    const rootBox = new THREE.Box3().setFromObject(model);
    const visor = model.getObjectByName("vanguard_visor");
    let facesPlusZ = true;
    if (visor) {
      const vb = new THREE.Box3().setFromObject(visor);
      const vc = vb.getCenter(new THREE.Vector3());
      const rc = rootBox.getCenter(new THREE.Vector3());
      facesPlusZ = vc.z >= rc.z;
    }

    const height = rootBox.max.y - rootBox.min.y;
    const scale = 1.85 / height;
    model.scale.setScalar(scale);
    model.position.y = -rootBox.min.y * scale;

    if (!facesPlusZ) model.rotation.y = Math.PI;

    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) o.material.envMapIntensity = 1.2;
      }
    });

    // the KayKit knight ships every weapon and shield as its own visible node —
    // hide the arms so he reads as a traveller, not a walking armoury
    for (const name of [
      "1H_Sword",
      "1H_Sword_Offhand",
      "2H_Sword",
      "Badge_Shield",
      "Rectangle_Shield",
      "Round_Shield",
      "Spike_Shield",
    ]) {
      const gear = model.getObjectByName(name);
      if (gear) gear.visible = false;
    }

    // the cape flutters on the GPU: a vertex wave that grows toward the hem and
    // speeds up with how fast he is moving — no per-frame work on the CPU
    const cape = model.getObjectByName("Rogue_Cape") || model.getObjectByName("Knight_Cape");
    if (cape && cape.isMesh) {
      cape.material = cape.material.clone();
      cape.frustumCulled = false;
      cape.material.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = capeUniforms.uTime;
        shader.uniforms.uSpeed = capeUniforms.uSpeed;
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>
            uniform float uTime;
            uniform float uSpeed;`
          )
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
            float hang = clamp(-position.y / 1.12, 0.0, 1.0); // 0 at the shoulders, 1 at the hem
            float w1 = sin(uTime * (1.6 + uSpeed * 2.4) + position.y * 3.0 + position.x * 2.2);
            float w2 = sin(uTime * (2.3 + uSpeed * 3.0) - position.y * 4.5 + position.x * 1.4);
            float amp = hang * hang * (0.05 + uSpeed * 0.24);
            transformed.z += (w1 * 0.6 + w2 * 0.4) * amp;
            transformed.x += w2 * amp * 0.35;
            transformed.y += abs(w1) * amp * 0.15;`
          );
      };
      cape.material.needsUpdate = true;
    }

    hero = new THREE.Group();
    hero.add(model);

    // the torch goes into the right hand bone so it swings with the arm
    const rightHand = model.getObjectByName("RightHand");
    if (rightHand) {
      rightHand.add(torchGroup);
      torchGroup.position.set(0, 0.08, 0.02);
      torchGroup.rotation.set(-1.2, 0, 0);
      torchGroup.scale.setScalar(0.9);
    } else {
      hero.add(torchGroup);
    }
    hero.add(torchLight);
    hero.add(torchLight.target);
    state.scene.add(hero);

    heroMixer = new THREE.AnimationMixer(model);

    // bind whichever naming scheme this rig uses (see CLIP_ALIAS)
    for (const [key, clip] of Object.entries(pickClip(gltf.animations))) {
      heroActions[key] = heroMixer.clipAction(clip);
    }
    if (heroActions.Idle) {
      heroActions.Idle.play();
      heroState = "Idle";
    }
  },
  undefined,
  (err) => console.warn("hero model failed to load", err)
);

function updateHero(dt) {
  const playerBody = state.playerBody;
  const driving = state.driving;
  const t = playerBody.translation();

  // contact shadow: follows the feet, fades and widens as the hero leaves the ground
  const feetY = t.y - 0.95;
  const lift = Math.max(0, feetY);
  contactShadow.position.x = t.x;
  contactShadow.position.z = t.z;
  contactShadow.material.opacity = Math.max(0, 0.75 - lift * 0.5);
  const k = 1 + lift * 0.35;
  contactShadow.scale.set(k, k, 1);
  contactShadow.visible = !driving;

  if (!hero) return;

  hero.position.set(t.x, t.y - 0.95, t.z);
  hero.visible = !driving;

  // airborne lean, a squash and a puff of dust on landing
  const grounded = state.charCtrl.computedGrounded();
  if (grounded) {
    // only a real fall kicks up dust — walking over the plaza used to trigger it
    if (!wasGrounded && airTime > 0.25) {
      burstAt(t.x, 0.12, t.z, 0xffd9a0);
      landSquash = 0.26;
    }
    airTime = 0;
  } else {
    airTime += dt;
  }
  wasGrounded = grounded;
  hero.rotation.x = grounded ? 0 : -0.16;
  if (landSquash > 0) {
    landSquash -= dt;
    hero.scale.y = 1 - Math.sin(Math.max(landSquash, 0) * 12) * 0.12;
  } else {
    hero.scale.y = 1;
  }

  // the torch comes out once the sun is down, or whenever you switch it on
  const torchLit = state.torchOn && skyState.nightFactor > 0.15 && !driving;
  torchGroup.visible = torchLit;
  torchLight.intensity = torchLit
    ? (24 + skyState.nightFactor * 14) * (0.88 + Math.random() * 0.24)
    : 0;

  torchPool.visible = torchLit;
  if (torchLit) {
    torchPool.position.x = t.x + Math.sin(hero.rotation.y) * 2.2;
    torchPool.position.z = t.z + Math.cos(hero.rotation.y) * 2.2;
    torchPool.material.opacity = 0.3 + Math.sin(state.clock.elapsedTime * 7) * 0.03;
  }

  // face the way you are moving, otherwise the way you are looking
  let targetYaw = hero.rotation.y;
  if (state.heroSpeed > 0.4) {
    targetYaw = Math.atan2(state.heroDirX, state.heroDirZ);
  } else if (!driving) {
    state.camera.getWorldDirection(state.tmpA);
    state.tmpA.y = 0;
    if (state.tmpA.lengthSq() > 0.001) targetYaw = Math.atan2(state.tmpA.x, state.tmpA.z);
  }

  let diff = targetYaw - hero.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  hero.rotation.y += diff * Math.min(1, dt * 12);

  // pick the clip that matches the speed, or the jump while in the air;
  // standing still at a station he looks into the distance, and while a panel
  // is open he talks
  const want = !grounded
    ? "Jump"
    : state.heroSpeed > 5.8
      ? "Run"
      : state.heroSpeed > 0.4
        ? "Walk"
        : getPanelOpen()
          ? "Talk"
          : getNearStation()
            ? "LookFar"
            : "Idle";
  if (want !== heroState && heroActions[want]) {
    const from = heroActions[heroState];
    const to = heroActions[want];
    to.reset().play();
    if (from) to.crossFadeFrom(from, 0.28, false);
    heroState = want;
  }

  if (heroMixer) heroMixer.update(dt);
}

  return {
    update: updateHero,
    actions: heroActions,
    capeUniforms,
    getHero: () => hero,
    getState: () => heroState,
  };
}
