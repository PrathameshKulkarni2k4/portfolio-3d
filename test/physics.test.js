import test from "node:test";
import assert from "node:assert/strict";
import { createPhysics } from "../src/core/physics.js";
import { terrainHeight } from "../src/world/terrain.js";

// ---------------------------------------------------------------------------
// The Rapier world. RAPIER is a dep, so the test hands in a fake that records
// every collider and body it is asked for — no wasm, no physics step, just the
// shape of the world main.js used to build inline.
// ---------------------------------------------------------------------------

function makeRAPIER() {
  const calls = { colliders: [], bodies: [], controllers: [], gravity: null };

  const colliderDesc = (kind, args) => {
    const d = { kind, args, translation: null, mass: null };
    d.setTranslation = (x, y, z) => {
      d.translation = [x, y, z];
      return d;
    };
    d.setMass = (m) => {
      d.mass = m;
      return d;
    };
    d.setRotation = (q) => {
      d.rotation = q;
      return d;
    };
    return d;
  };

  const bodyDesc = (kind) => {
    const d = { kind, translation: null, linear: null, angular: null, ccd: false };
    d.setTranslation = (x, y, z) => {
      d.translation = [x, y, z];
      return d;
    };
    d.setLinearDamping = (v) => {
      d.linear = v;
      return d;
    };
    d.setAngularDamping = (v) => {
      d.angular = v;
      return d;
    };
    d.setCcdEnabled = (v) => {
      d.ccd = v;
      return d;
    };
    return d;
  };

  class World {
    constructor(gravity) {
      calls.gravity = gravity;
    }
    createCollider(desc, body) {
      calls.colliders.push({ desc, body });
      return { kind: "collider" };
    }
    createRigidBody(desc) {
      const body = { desc, locked: null, lockRotations: (...a) => (body.locked = a) };
      calls.bodies.push(body);
      return body;
    }
    createCharacterController(offset) {
      const c = { offset, autostep: null, snap: null, impulses: null };
      c.enableAutostep = (...a) => {
        c.autostep = a;
        return c;
      };
      c.enableSnapToGround = (v) => {
        c.snap = v;
        return c;
      };
      c.setApplyImpulsesToDynamicBodies = (v) => {
        c.impulses = v;
        return c;
      };
      calls.controllers.push(c);
      return c;
    }
  }

  const RAPIER = {
    World,
    ColliderDesc: {
      cuboid: (x, y, z) => colliderDesc("cuboid", [x, y, z]),
      heightfield: (n, m, heights, scale) =>
        colliderDesc("heightfield", [n, m, heights, scale]),
      cylinder: (hh, r) => colliderDesc("cylinder", [hh, r]),
      trimesh: (vertices, indices) => colliderDesc("trimesh", [vertices, indices]),
      capsule: (hh, r) => colliderDesc("capsule", [hh, r]),
    },
    RigidBodyDesc: {
      kinematicPositionBased: () => bodyDesc("kinematic"),
      dynamic: () => bodyDesc("dynamic"),
    },
  };

  return { RAPIER, calls };
}

const BUILDINGS = [
  { x: 5, h: 10, z: -4, w: 4, d: 6 },
  { x: -8, h: 6, z: 7, w: 3, d: 3 },
];
const CAR_START = { x: 0, y: 1, z: 12 };

function build(buildings = BUILDINGS) {
  const { RAPIER, calls } = makeRAPIER();
  const mod = createPhysics({ RAPIER, terrainHeight, buildings, carStart: CAR_START });
  return { mod, calls };
}

test("the world pulls down at -22 and starts with a flat ground slab", () => {
  const { calls } = build();
  assert.deepEqual(calls.gravity, { x: 0, y: -22, z: 0 });
  const ground = calls.colliders[0].desc;
  assert.equal(ground.kind, "cuboid");
  assert.deepEqual(ground.args, [120, 0.5, 120]);
  assert.deepEqual(ground.translation, [0, -0.5, 0]);
});

test("the hill collider is a heightfield built from terrainHeight()", () => {
  const { calls } = build();
  const hf = calls.colliders[1].desc;
  assert.equal(hf.kind, "heightfield");
  const [N, M, heights, scale] = hf.args;
  assert.equal(N, 96);
  assert.equal(M, 96);
  assert.equal(heights.length, 97 * 97);
  assert.deepEqual(scale, { x: 420, y: 1, z: 420 });
  assert.deepEqual(hf.translation, [0, -0.03, 0]);

  // the same function the visual terrain uses, sampled at the grid corners
  for (const [i, j] of [
    [0, 0],
    [96, 96],
    [48, 12],
    [70, 90],
  ]) {
    const x = -210 + (i / 96) * 420;
    const z = -210 + (j / 96) * 420;
    // the heights are a Float32Array, so compare at float32 precision
    assert.equal(heights[j * 97 + i], Math.fround(terrainHeight(x, z)));
  }
});

test("one box collider per building, sitting on the ground", () => {
  const { calls } = build();
  const b = BUILDINGS[0];
  const box = calls.colliders[2].desc;
  assert.equal(box.kind, "cuboid");
  assert.deepEqual(box.args, [b.w / 2, b.h / 2, b.d / 2]);
  assert.deepEqual(box.translation, [b.x, b.h / 2, b.z]);
});

test("the monument gets a cylinder collider", () => {
  const { calls } = build();
  const cyl = calls.colliders[2 + BUILDINGS.length].desc;
  assert.equal(cyl.kind, "cylinder");
  assert.deepEqual(cyl.args, [5.5, 3.3]);
  assert.deepEqual(cyl.translation, [0, 5.5, -2]);
});

test("with no buildings the world is ground, heightfield, monument and the two bodies", () => {
  const { calls } = build([]);
  assert.equal(calls.colliders.length, 5);
  assert.deepEqual(
    calls.colliders.map((c) => c.desc.kind),
    ["cuboid", "heightfield", "cylinder", "capsule", "cuboid"]
  );
});

test("the player is a kinematic capsule with a character controller", () => {
  const { mod, calls } = build();
  assert.equal(mod.playerBody.desc.kind, "kinematic");
  assert.deepEqual(mod.playerBody.desc.translation, [0, 1.1, 12]);

  const capsule = calls.colliders.find((c) => c.desc.kind === "capsule");
  assert.deepEqual(capsule.desc.args, [0.6, 0.35]);
  assert.equal(capsule.body, mod.playerBody);
  assert.ok(mod.playerCollider);

  const c = calls.controllers[0];
  assert.equal(c.offset, 0.05);
  assert.deepEqual(c.autostep, [0.4, 0.2, true]);
  assert.equal(c.snap, 0.4);
  assert.equal(c.impulses, true);
  assert.equal(mod.charCtrl, c);
  assert.equal(mod.EYE, 0.9);
});

test("the car body is dynamic, rotation-locked, damped and takes the start position", () => {
  const { mod, calls } = build();
  const desc = mod.carBody.desc;
  assert.equal(desc.kind, "dynamic");
  assert.deepEqual(desc.translation, [CAR_START.x, CAR_START.y, CAR_START.z]);
  assert.equal(desc.linear, 0.6);
  assert.equal(desc.angular, 5);
  assert.equal(desc.ccd, true);
  assert.deepEqual(mod.carBody.locked, [true, true]);

  const box = calls.colliders.find((c) => c.desc.mass === 900);
  assert.deepEqual(box.desc.args, [0.95, 0.45, 2.1]);
  assert.equal(box.body, mod.carBody);
});

test("createPhysics returns the handles main.js assigns onto state", () => {
  const { mod } = build();
  for (const key of ["world", "playerBody", "playerCollider", "charCtrl", "carBody", "EYE"]) {
    assert.ok(key in mod, `${key} is returned`);
  }
});

/* ------------------------------------------------------------------ */
/* Volume 2's districts: authored geometry, built here (rule 6)        */
/* ------------------------------------------------------------------ */

test("the lane's colliders are built: trimesh, cuboid with a yaw, cylinder", () => {
  const { RAPIER, calls } = makeRAPIER();
  const laneColliders = [
    {
      kind: "trimesh",
      vertices: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]),
      indices: new Uint32Array([0, 1, 2]),
    },
    { kind: "cuboid", hx: 2, hy: 3, hz: 0.5, x: 4, y: 3, z: -2, yaw: Math.PI / 2 },
    { kind: "cylinder", radius: 0.18, halfHeight: 1.6, x: 1, y: 3.6, z: 1 },
  ];
  createPhysics({ RAPIER, terrainHeight, buildings: [], carStart: CAR_START, laneColliders });

  const built = calls.colliders.map((c) => c.desc);
  const mesh = built.find((d) => d.kind === "trimesh");
  assert.ok(mesh, "no trimesh collider was built for the lane");
  assert.equal(mesh.args[1].length, 3);

  const box = built.find((d) => d.kind === "cuboid" && d.translation?.[0] === 4);
  assert.deepEqual(box.args, [2, 3, 0.5]);
  assert.deepEqual(box.translation, [4, 3, -2]);
  assert.ok(Math.abs(box.rotation.w - Math.cos(Math.PI / 4)) < 1e-9, "the wall was not turned by its yaw");
  assert.ok(Math.abs(box.rotation.y - Math.sin(Math.PI / 4)) < 1e-9);

  const post = built.find((d) => d.kind === "cylinder" && d.args[1] === 0.18);
  assert.ok(post, "the lamp post got no cylinder collider");
  assert.deepEqual(post.args, [1.6, 0.18]);
});
