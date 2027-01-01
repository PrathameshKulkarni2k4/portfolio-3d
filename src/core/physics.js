// ---------------------------------------------------------------------------
// The Rapier physics world: the ground slab, the heightfield built from
// terrainHeight(), the building boxes, the monument cylinder, the player's
// capsule and character controller, and the car's rigid body.
//
// RAPIER is handed in as a dep (main.js awaits RAPIER.init() first), so this
// module never touches the wasm at import time and a test can pass a fake.
// The bodies are created here and driven by game/car.js and game/loop.js.
// ---------------------------------------------------------------------------

export function createPhysics(deps) {
  const { RAPIER, terrainHeight, buildings = [], carStart, laneColliders = [] } = deps;

  const world = new RAPIER.World({ x: 0, y: -22, z: 0 });

  // ground: a flat slab under the plaza ...
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(120, 0.5, 120).setTranslation(0, -0.5, 0)
  );

  // ... and a heightfield for the hills, built from the same terrainHeight()
  {
    const N = 96;
    const SIZE = 420;
    const heights = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const x = -SIZE / 2 + (i / N) * SIZE;
        const z = -SIZE / 2 + (j / N) * SIZE;
        heights[j * (N + 1) + i] = terrainHeight(x, z);
      }
    }
    const hf = RAPIER.ColliderDesc.heightfield(N, N, heights, {
      x: SIZE,
      y: 1,
      z: SIZE,
    }).setTranslation(0, -0.03, 0);
    world.createCollider(hf);
  }

  // buildings
  for (const b of buildings) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(
        b.x,
        b.h / 2,
        b.z
      )
    );
  }

  // Volume 2's districts: authored geometry with its own colliders. world/lane.js
  // hands them over as plain data — a trimesh, a cuboid with a yaw, a cylinder —
  // so the district module never touches Rapier itself.
  for (const c of laneColliders) {
    let desc = null;
    if (c.kind === "trimesh") {
      desc = RAPIER.ColliderDesc.trimesh(c.vertices, c.indices);
    } else if (c.kind === "cuboid") {
      desc = RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz).setTranslation(c.x, c.y, c.z);
      if (c.yaw) {
        desc = desc.setRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) });
      }
    } else if (c.kind === "cylinder") {
      desc = RAPIER.ColliderDesc.cylinder(c.halfHeight, c.radius).setTranslation(c.x, c.y, c.z);
    }
    if (desc) world.createCollider(desc);
  }

  // monument collider
  world.createCollider(
    RAPIER.ColliderDesc.cylinder(5.5, 3.3).setTranslation(0, 5.5, -2)
  );

  const playerBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.1, 12)
  );
  const playerCollider = world.createCollider(
    RAPIER.ColliderDesc.capsule(0.6, 0.35),
    playerBody
  );

  const charCtrl = world.createCharacterController(0.05);
  charCtrl.enableAutostep(0.4, 0.2, true);
  charCtrl.enableSnapToGround(0.4);
  charCtrl.setApplyImpulsesToDynamicBodies(true);

  const EYE = 0.9;

  // the car body: dynamic, rotations locked, yaw set by hand
  const carBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(carStart.x, carStart.y, carStart.z)
      .setLinearDamping(0.6)
      .setAngularDamping(5)
      .setCcdEnabled(true)
  );
  carBody.lockRotations(true, true);
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.95, 0.45, 2.1).setMass(900),
    carBody
  );

  return { world, playerBody, playerCollider, charCtrl, carBody, EYE };
}
