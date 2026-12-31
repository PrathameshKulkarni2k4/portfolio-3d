// ---------------------------------------------------------------------------
// The car: the placeholder mesh that the Ferrari 458 glb is swapped into, the
// driving physics, getting in and out, and the storm chaser that hunts you out
// on the hills. The rigid body itself is created in main.js with the rest of
// the physics world; this module only drives it.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createCar(state, deps) {
  const {
    loader,
    assetBase,
    getWeather,
    getGame,
    getMobileActive,
    getMoveX,
    getMoveZ,
    terrainHeight,
    hurt,
    sfx,
    getPromptEl,
    getEVerb,
  } = deps;

const CAR = {
  start: new THREE.Vector3(5.5, 0.95, 8.5),
  maxSpeed: 24,
  reverseSpeed: 8,
  accel: 15,
  brake: 30,
  drag: 0.45,
};

function buildCarMesh() {
  const group = new THREE.Group();
  const tails = [];

  const paint = new THREE.MeshStandardMaterial({
    color: 0x141824,
    metalness: 0.75,
    roughness: 0.35,
    emissive: new THREE.Color(0x0b1224),
    emissiveIntensity: 0.5,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 4.2), paint);
  body.position.y = 0;
  body.userData.placeholder = true;
  group.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.5, 2.0),
    new THREE.MeshStandardMaterial({
      color: 0x0b1020,
      metalness: 0.5,
      roughness: 0.15,
      emissive: new THREE.Color(0x1e293b),
      emissiveIntensity: 0.7,
    })
  );
  cabin.position.set(0, 0.5, -0.15);
  cabin.userData.placeholder = true;
  group.add(cabin);

  // underglow
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.06, 3.9),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 3,
    })
  );
  glow.position.y = -0.42;
  group.add(glow);

  // headlights
  for (const x of [-0.6, 0.6]) {
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.12, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0xfff6c8),
        emissiveIntensity: 4,
      })
    );
    light.position.set(x, 0.02, 2.12);
    group.add(light);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.12, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0xff2d55),
        emissiveIntensity: 3,
      })
    );
    tail.position.set(x, 0.02, -2.12);
    group.add(tail);
    tails.push(tail);
  }

  // wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0a,
    roughness: 0.9,
  });
  const wheels = [];
  for (const [x, z] of [
    [-0.98, 1.35],
    [0.98, 1.35],
    [-0.98, -1.35],
    [0.98, -1.35],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(x, -0.15, z);
    w.userData.placeholder = true;
    group.add(w);
    wheels.push(w);
  }

  // headlight cones
  const beam = new THREE.SpotLight(0xfff6c8, 40, 26, 0.5, 0.6, 1.4);
  beam.position.set(0, 0.1, 2.0);
  beam.target.position.set(0, -0.6, 12);
  group.add(beam);
  group.add(beam.target);

  return { group, wheels, tails };
}

const carMesh = buildCarMesh();
state.scene.add(carMesh.group);
state.carMesh = carMesh;

/* ------------------------------------------------------------------ */
/* The storm chaser: a patrol car that hunts you out on the hills      */
/* ------------------------------------------------------------------ */

const chaser = buildCarMesh();
chaser.group.visible = false;
state.scene.add(chaser.group);

let chaseOn = false;
let chaseCooldown = 0;

function updateChase(dt) {
  const game = getGame();
  if (getWeather() !== 2 || game.finished) {
    if (chaseOn) {
      chaseOn = false;
      chaser.group.visible = false;
    }
    return;
  }

  const playerBody = state.playerBody;
  const pt = playerBody.translation();
  const fromCentre = Math.hypot(pt.x, pt.z);

  if (!chaseOn) {
    chaseCooldown -= dt;
    // it only comes for you on the hills, never inside the plaza
    if (fromCentre > 34 && chaseCooldown <= 0) {
      chaseOn = true;
      const a = Math.random() * Math.PI * 2;
      const x = pt.x + Math.cos(a) * 42;
      const z = pt.z + Math.sin(a) * 42;
      chaser.group.position.set(x, terrainHeight(x, z), z);
      chaser.group.visible = true;
      sfx.sentinel();
    }
    return;
  }

  // the plaza is the safe zone
  if (fromCentre < 28) {
    chaseOn = false;
    chaser.group.visible = false;
    chaseCooldown = 4;
    return;
  }

  const dx = pt.x - chaser.group.position.x;
  const dz = pt.z - chaser.group.position.z;
  const dist = Math.hypot(dx, dz);
  const speed = 13;

  if (dist > 0.01) {
    chaser.group.position.x += (dx / dist) * speed * dt;
    chaser.group.position.z += (dz / dist) * speed * dt;
    chaser.group.rotation.y = Math.atan2(dx, dz);
  }
  chaser.group.position.y = terrainHeight(
    chaser.group.position.x,
    chaser.group.position.z
  );
  for (const w of chaser.wheels) w.rotation.x += speed * dt * 1.6;

  if (dist < 3) {
    hurt(16);
    chaseCooldown = 6;
    const a = Math.random() * Math.PI * 2;
    chaser.group.position.x = pt.x + Math.cos(a) * 30;
    chaser.group.position.z = pt.z + Math.sin(a) * 30;
  }
}

// the real car: three.js's Ferrari 458 glb (MIT), swapped in over the placeholder
loader.load(
  `${assetBase}models/car.glb`,
  (gltf) => {
    const model = gltf.scene;

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = 4.2 / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.rotation.y = Math.PI; // the model faces -z, our car faces +z

    const box2 = new THREE.Box3().setFromObject(model);
    const centre = new THREE.Vector3();
    box2.getCenter(centre);
    model.position.x -= centre.x;
    model.position.z -= centre.z;
    model.position.y -= box2.min.y + 0.45; // wheels on the ground

    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.material) o.material.envMapIntensity = 1.4;
    });

    model.traverse((o) => {
      if (/^wheel_(fl|fr|rl|rr)$/.test(o.name)) carMesh.wheels.push(o);
    });

    carMesh.group.traverse((o) => {
      if (o.userData.placeholder) o.visible = false;
    });

    carMesh.group.add(model);
  },
  undefined,
  (err) => console.warn("car model failed to load", err)
);

function enterCar() {
  state.driving = true;
  state.keys.clear();
  getPromptEl().textContent = `${getEVerb()} E — exit car`;
  getPromptEl().classList.remove("hidden");
  // keep pointer lock so Esc still works, but stop the walking body
  if (!getMobileActive() && !state.controls.isLocked) state.controls.lock();
}

function exitCar() {
  state.driving = false;
  const t = state.carBody.translation();
  // step out to the left of the car
  const side = new THREE.Vector3(Math.cos(state.carYaw), 0, -Math.sin(state.carYaw));
  state.playerBody.setTranslation(
    { x: t.x + side.x * 2.6, y: 1.1, z: t.z + side.z * 2.6 },
    true
  );
  state.carSpeed = 0;
  state.carBody.setLinvel({ x: 0, y: state.carBody.linvel().y, z: 0 }, true);
  getPromptEl().classList.add("hidden");
  state.nearCar = false;
}

function syncCarMesh() {
  const t = state.carBody.translation();
  carMesh.group.position.set(t.x, t.y, t.z);
  carMesh.group.rotation.y = state.carYaw;
}

function driveCar(dt) {
  const keys = state.keys;
  const game = state.game;
  const mobileActive = getMobileActive();
  const moveX = getMoveX();
  const moveZ = getMoveZ();
  let carSpeed = state.carSpeed;
  let carYaw = state.carYaw;

  const throttle =
    (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
    (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) +
    (mobileActive ? Math.round(moveZ) : 0);
  const steer =
    (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) -
    (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
    (mobileActive ? Math.round(moveX) : 0);
  const braking = keys.has("Space");

  if (braking) {
    const sign = Math.sign(carSpeed);
    carSpeed -= sign * CAR.brake * dt;
    if (Math.sign(carSpeed) !== sign) carSpeed = 0;
  } else if (throttle !== 0) {
    carSpeed += throttle * CAR.accel * dt;
  }

  // drag, always
  carSpeed *= Math.pow(1 - CAR.drag, dt);
  if (Math.abs(carSpeed) < 0.05 && throttle === 0) carSpeed = 0;

  const boost = keys.has("ShiftLeft") && game.stones >= 5 ? 1.5 : 1;
  carSpeed = Math.max(
    -CAR.reverseSpeed,
    Math.min(CAR.maxSpeed * boost, carSpeed)
  );

  // steering only bites when the car is moving
  const steerFactor = Math.min(Math.abs(carSpeed) / 9, 1);
  carYaw += steer * steerFactor * 1.9 * dt * Math.sign(carSpeed || 1);

  const fwd = state.tmpA.set(Math.sin(carYaw), 0, Math.cos(carYaw));
  const lin = state.carBody.linvel();
  state.carBody.setLinvel(
    { x: fwd.x * carSpeed, y: lin.y, z: fwd.z * carSpeed },
    true
  );

  const q = new THREE.Quaternion().setFromAxisAngle(state.up, carYaw);
  state.carBody.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);

  state.carSpeed = carSpeed;
  state.carYaw = carYaw;

  syncCarMesh();

  // wheel spin
  const spin = carSpeed * dt * 2.4;
  for (const w of carMesh.wheels) w.rotation.x += spin;

  state.fovTarget = 70 + Math.min(Math.abs(carSpeed) / 24, 1) * 4 + (boost > 1 ? 6 : 0);

  if (carMesh.tails) {
    const braking = keys.has("Space");
    for (const tail of carMesh.tails) {
      tail.material.emissiveIntensity = braking ? 8 : 3;
    }
  }

  // chase camera
  const ct = state.carBody.translation();
  state.camDesired.set(
    ct.x - fwd.x * 8.5,
    ct.y + 4.2,
    ct.z - fwd.z * 8.5
  );
  state.camera.position.lerp(state.camDesired, 1 - Math.pow(0.001, dt));
  state.camTarget.set(ct.x + fwd.x * 3, ct.y + 0.8, ct.z + fwd.z * 3);
  state.camera.lookAt(state.camTarget);
}

  return {
    CAR,
    carMesh,
    chaser,
    buildCarMesh,
    driveCar,
    syncCarMesh,
    enterCar,
    exitCar,
    updateChase,
  };
}
