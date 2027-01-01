// ---------------------------------------------------------------------------
// Shared state: the values the hero, the car and the loop all read and write.
// It is one plain object created before anything else, so a module can hold on
// to it long before main.js has filled it in — no const is ever read before its
// declaration, which is what used to bite when the sections lived in one file.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createState() {
  return {
    // engine and physics, filled in by main.js as they come up
    scene: null,
    camera: null,
    renderer: null,
    composer: null,
    world: null,
    playerBody: null,
    playerCollider: null,
    charCtrl: null,
    carBody: null,
    carMesh: null,
    keys: null,
    game: null,
    controls: null,
    // the run recorder/replayer, created in main.js before the world is built
    replay: null,

    // scratch vectors and the clock, shared so the modules don't each carry
    // their own copy
    clock: new THREE.Clock(),
    tmpA: new THREE.Vector3(),
    tmpB: new THREE.Vector3(),
    forward: new THREE.Vector3(),
    up: new THREE.Vector3(0, 1, 0),
    camTarget: new THREE.Vector3(),
    camDesired: new THREE.Vector3(),

    // the hero: the walker writes the speed and heading, the hero animation reads them
    heroSpeed: 0,
    heroDirX: 0,
    heroDirZ: 0,
    torchOn: true,

    // the car: the driver writes these, the minimap and the HUD read them
    driving: false,
    carSpeed: 0,
    carYaw: 0,
    fovTarget: 70,

    // interaction: the loop writes what is nearby, the prompts read it
    nearStation: null,
    nearCar: false,
    moveTarget: null,

    // loop bits other files touch: the jump impulse, a hit shake, lightning,
    // the fly-in
    vy: 0,
    shake: 0,
    flashLevel: 0,
    introT: 0,
    // a short message the walker shows in place of the proximity prompt,
    // { text, until } in performance.now() milliseconds
    promptFlash: null,
  };
}
