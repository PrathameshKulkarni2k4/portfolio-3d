// ---------------------------------------------------------------------------
// Props: the station guardians (skinned clones of the RobotExpressive rig) and
// the Doom monument at the centre of the plaza.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { STATIONS } from "../config.js";

export const DOOM_GOLD = 0xffb347;

export function createGuardians({ scene, loader, assetBase, glowTexture }) {
  const guides = [];

  loader.load(
    `${assetBase}models/guardian.glb`,
    (gltf) => {
      for (const st of STATIONS) {
        const model = cloneSkinned(gltf.scene);

        model.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.material && o.material.name === "Main") {
            o.material = o.material.clone();
            o.material.color.setHex(st.color);
            o.material.emissive = new THREE.Color(st.color);
            o.material.emissiveIntensity = 0.35;
          }
        });

        // the skinned bounding box of this rig reads far too large, so use a
        // fixed scale instead (the armature carries a 100x scale internally)
        const scale = 0.82;
        model.scale.setScalar(scale);
        model.position.y = 0;

        // glowing eyes: the rig's dark material picks up the station colour
        model.traverse((o) => {
          if (o.isMesh && o.material && o.material.name === "Black") {
            o.material = o.material.clone();
            o.material.color.setHex(0x1a1206);
            o.material.emissive = new THREE.Color(0xfff0c4);
            o.material.emissiveIntensity = 1.5;
          }
        });

        const group = new THREE.Group();
        group.add(model);

        // soft aura behind the figure
        const aura = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTexture,
            color: st.color,
            transparent: true,
            opacity: 0.07,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        aura.position.set(0, 1.25, -0.1);
        aura.scale.set(3.4, 3.4, 1);
        group.add(aura);

        // a rune ring turning slowly above the head
        const rune = new THREE.Mesh(
          new THREE.TorusGeometry(0.8, 0.018, 6, 48),
          new THREE.MeshStandardMaterial({
            color: 0x000000,
            emissive: new THREE.Color(st.color),
            emissiveIntensity: 0.8,
          })
        );
        rune.rotation.x = Math.PI / 2;
        rune.position.y = 2.45;
        group.add(rune);

        group.position.set(st.pos[0], 0, st.pos[2]);
        scene.add(group);

        const mixer = new THREE.AnimationMixer(model);
        const clips = {};
        for (const clip of gltf.animations) {
          clips[clip.name] = mixer.clipAction(clip);
        }
        if (clips.Idle) clips.Idle.play();

        guides.push({ st, mesh: group, mixer, clips, aura, rune, awake: false, state: "Idle" });
      }
    },
    undefined,
    (err) => console.warn("guardian model failed to load", err)
  );


  return guides;
}

export function createMonument(scene) {
  const DOOM_GOLD = 0xffb347;

  function buildDoomMonument() {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({
      color: 0x0a120e,
      roughness: 0.4,
      metalness: 0.85,
      emissive: new THREE.Color(0x062014),
      emissiveIntensity: 0.8,
    });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 1.0, 24), metal);
    plinth.position.y = 0.5;
    g.add(plinth);

    const step = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.8, 24), metal);
    step.position.y = 1.4;
    g.add(step);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.06, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(DOOM_GOLD),
        emissiveIntensity: 1.3,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.6;
    g.add(ring);

    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.0, 5.2, 10), metal);
    cloak.position.y = 4.4;
    g.add(cloak);

    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), metal);
    shoulders.scale.set(1.15, 0.55, 0.9);
    shoulders.position.y = 6.9;
    g.add(shoulders);

    const hood = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.6, 12), metal);
    hood.position.y = 9.2;
    g.add(hood);

    const mask = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0x8b968f, roughness: 0.45, metalness: 0.9 })
    );
    mask.scale.set(0.8, 1.05, 0.62);
    mask.position.set(0, 8.25, 0.5);
    g.add(mask);

    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(DOOM_GOLD),
      emissiveIntensity: 5,
    });
    for (const sx of [-0.32, 0.32]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.06), eyeMat);
      eye.position.set(sx, 8.5, 1.28);
      eye.rotation.z = sx < 0 ? 0.25 : -0.25;
      g.add(eye);
    }

    const light = new THREE.PointLight(DOOM_GOLD, 14, 26, 2);
    light.position.set(0, 4.5, 3.5);
    light.userData.pointLightRole = "monument";
    g.add(light);

    /* ---- extra detail: a proper hooded figure ---- */

    // a lower step and a rune band round the plinth
    const stepLow = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.5, 0.4, 24), metal);
    stepLow.position.y = 0.2;
    g.add(stepLow);

    const runeBand = new THREE.Mesh(
      new THREE.TorusGeometry(3.72, 0.05, 8, 64),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(DOOM_GOLD),
        emissiveIntensity: 1.6,
      })
    );
    runeBand.rotation.x = Math.PI / 2;
    runeBand.position.y = 1.0;
    g.add(runeBand);

    // cloak folds: a ring of thin vertical ridges down the robe
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const fold = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.12, 4.6, 6),
        metal
      );
      fold.position.set(Math.cos(a) * 1.55, 4.4, Math.sin(a) * 1.55);
      fold.rotation.y = -a;
      g.add(fold);
    }

    // chest plate and a golden clasp
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.5), metal);
    chest.position.set(0, 6.4, 0.85);
    g.add(chest);

    const clasp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3, 0),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(DOOM_GOLD),
        emissiveIntensity: 2.6,
      })
    );
    clasp.position.set(0, 6.5, 1.15);
    g.add(clasp);

    // shoulder spikes
    for (const sx of [-1, 1]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.4, 8), metal);
      spike.position.set(sx * 1.5, 7.5, 0);
      spike.rotation.z = sx * -0.5;
      g.add(spike);

      // arms hanging at the sides
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 3.2, 8), metal);
      arm.position.set(sx * 1.75, 5.4, 0.1);
      arm.rotation.z = sx * 0.12;
      g.add(arm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), metal);
      hand.position.set(sx * 1.95, 3.7, 0.1);
      g.add(hand);
    }

    // a crown of spikes round the hood
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 5), metal);
      spike.position.set(Math.cos(a) * 0.85, 10.1, Math.sin(a) * 0.85 - 0.15);
      spike.rotation.z = Math.cos(a) * 0.4;
      spike.rotation.x = -Math.sin(a) * 0.4;
      g.add(spike);
    }

    // brow ridge and jaw line on the mask
    const brow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.2), metal);
    brow.position.set(0, 8.95, 1.0);
    g.add(brow);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.25), metal);
    jaw.position.set(0, 7.75, 0.95);
    g.add(jaw);

    /* ---- a second detail layer: collar, belt, boots, orb ---- */

    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.16, 8, 32), metal);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 7.6, 0);
    g.add(collar);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.32, 0.4, 16), metal);
    belt.position.y = 3.5;
    g.add(belt);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.42, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(DOOM_GOLD),
        emissiveIntensity: 1.8,
      })
    );
    buckle.position.set(0, 3.5, 1.2);
    g.add(buckle);

    // knee plates and boots
    for (const sx of [-1, 1]) {
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), metal);
      knee.position.set(sx * 0.62, 2.35, 0.28);
      g.add(knee);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.9), metal);
      boot.position.set(sx * 0.62, 2.1, 0.28);
      g.add(boot);
    }

    // a glowing orb held between the hands
    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(DOOM_GOLD),
        emissiveIntensity: 2.2,
      })
    );
    orb.position.set(0, 3.4, 1.4);
    g.add(orb);

    // a hood rim so the cowl reads as fabric, not a cone
    const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.12, 8, 32), metal);
    hoodRim.rotation.x = Math.PI / 2;
    hoodRim.position.set(0, 8.05, 0.15);
    g.add(hoodRim);

    return g;
  }

  const monument = buildDoomMonument();
  monument.position.set(0, 0, -2);
  scene.add(monument);


  return monument;
}
