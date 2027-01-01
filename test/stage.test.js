import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createStage, createShadowPass } from "../src/core/stage.js";

// ---------------------------------------------------------------------------
// The stage: the two accent lights, and the one-off shadow pass that sweeps
// the finished scene. Real three.js objects, no DOM.
// ---------------------------------------------------------------------------

test("createStage adds a cool rim light and a wide plaza fill", () => {
  const scene = new THREE.Scene();
  const { rim, plazaFill } = createStage(scene);
  assert.equal(rim.isDirectionalLight, true);
  assert.equal(rim.color.getHex(), 0x34d399);
  assert.equal(rim.intensity, 0.35);
  assert.deepEqual([rim.position.x, rim.position.y, rim.position.z], [30, 18, -30]);

  assert.equal(plazaFill.isPointLight, true);
  assert.equal(plazaFill.color.getHex(), 0xffc27a);
  assert.equal(plazaFill.intensity, 140);
  assert.deepEqual([plazaFill.position.x, plazaFill.position.y, plazaFill.position.z], [0, 26, 0]);

  assert.ok(scene.children.includes(rim));
  assert.ok(scene.children.includes(plazaFill));
});

function sceneForShadows() {
  const scene = new THREE.Scene();
  const big = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshStandardMaterial());
  const small = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial());
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(4, 4, 4),
    new THREE.MeshStandardMaterial({ transparent: true })
  );
  const shader = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.ShaderMaterial());
  const excluded = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshStandardMaterial());
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial());
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial());
  scene.add(big, small, glass, shader, excluded, ground, plaza);
  return { scene, big, small, glass, shader, excluded, ground, plaza };
}

test("the shadow pass lights up big opaque meshes and skips the rest", () => {
  const { scene, big, small, glass, shader, excluded } = sceneForShadows();
  const counts = createShadowPass(scene, { exclude: [excluded] });

  assert.equal(big.castShadow, true);
  assert.equal(big.receiveShadow, true);
  assert.equal(small.receiveShadow, true);
  assert.equal(small.castShadow, false, "a 1x1 plane is too small to cast");

  assert.equal(glass.receiveShadow, false, "transparent materials are left alone");
  assert.equal(shader.receiveShadow, false, "shader materials are left alone");
  assert.equal(excluded.receiveShadow, false, "excluded meshes are left alone");

  // the two 10x10 planes are big enough to cast too, so cast is big + ground + plaza
  assert.equal(counts.cast, 3);
  assert.equal(counts.receive, 4, "big, small, ground and plaza");
});

test("the ground and the plaza are told to receive shadows explicitly", () => {
  const { scene, ground, plaza } = sceneForShadows();
  createShadowPass(scene, { ground, plaza });
  assert.equal(ground.receiveShadow, true);
  assert.equal(plaza.receiveShadow, true);
});

test("the shadow pass computes a bounding sphere when the mesh has none", () => {
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshStandardMaterial());
  assert.equal(mesh.geometry.boundingSphere, null);
  scene.add(mesh);
  createShadowPass(scene);
  assert.ok(mesh.geometry.boundingSphere);
  assert.equal(mesh.castShadow, true);
});
