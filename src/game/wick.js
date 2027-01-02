// ---------------------------------------------------------------------------
// The Wick Rule — Lamplighter's Lane's one mechanic. Oil is the only currency:
// ten oil plants a lamp on a dead post after a 0.35 s hold, the lamp burns for
// 45 s and holds a 7.0-unit radius of light, and the shadow volumes in the lane
// advance at 1.2 u/s unless a lit lamp is inside their radius. A shadow front
// that touches the player costs 5 oil and pushes them 3 units away; at 0 oil
// the player is snuffed and respawns at the Wicket Gate with 20 oil. Oil is
// drawn at the lane's three wick fonts: 20 on a key press (3 s lockout) and
// 0.5 a second just for standing at one.
//
// The lamp meshes, the burn timer and the dimming all live in game/lamps.js —
// this module asks for a lamp through the `buildLamp` dep rather than making
// its own (see ARCHITECTURE.md, rule 2).
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { LANE, WICK, FIRST_STEPS, inLaneWedge } from "../config.js";
import { LANE_LORE } from "../content.js";
import { hapticPlant, hapticHit } from "../ui/haptics.js";

/* ------------------------------------------------------------------------- */
/* the two pure rules, exported so the tests can drive them on their own     */
/* ------------------------------------------------------------------------- */

// the light the lamps throw over one shadow volume: a volume whose origin sits
// inside any lit lamp's radius is being pushed back, one that is not is being
// swallowed. `lamps` is any list of { x, z, lit }.
export function volumeLit(lamps, x, z, radius = WICK.lampRadius) {
  for (const l of lamps) {
    if (!l || l.lit === false) continue;
    if (Math.hypot(l.x - x, l.z - z) < radius) return true;
  }
  return false;
}

// one frame of a shadow front: it recedes at 2.0 u/s under a lit lamp and
// advances at 1.2 u/s in the dark, never below 0 and never past the cap
// `volumeMaxFront` — the lane's own length is the only real limit.
export function stepFront(front, dt, lit) {
  const next = lit ? front - WICK.shadowRecede * dt : front + WICK.shadowAdvance * dt;
  return Math.max(0, Math.min(WICK.volumeMaxFront, next));
}

export function createWick(scene, deps) {
  const { state, getPlayer, lane, buildLamp, updateLamps, extinguishAll, sfx } = deps;

  const oilStatEl = document.getElementById("stat-oil");
  const notePanel = document.getElementById("note-panel");
  const noteTitle = document.getElementById("note-title");
  const noteText = document.getElementById("note-text");
  const promptEl = document.getElementById("prompt");

  const padY = lane.padY;
  const posts = lane.posts.map((p) => ({ ...p, lit: false, lamp: null }));
  const fonts = lane.fonts || [];
  const planted = [];

  let oil = WICK.startOil;
  let holding = false;
  let holdT = 0;
  let holdPost = null;
  let snuffT = 0;
  let push = null;
  let hitCool = 0;
  let refillCool = 0;
  let loreT = 0;
  let loreShown = false;
  let hinted = false;

  /* ------------------------------------------------------------------ */
  /* oil — the only number in the district                               */
  /* ------------------------------------------------------------------ */

  function setOil(v) {
    oil = Math.max(0, Math.min(WICK.oilCap, v));
    if (oilStatEl) oilStatEl.textContent = String(Math.round(oil));
    return oil;
  }

  // clamped both ways, so nothing in the district can push oil out of [0, 100]
  function addOil(delta) {
    return setOil(oil + delta);
  }

  /* ------------------------------------------------------------------ */
  /* the shadow volumes                                                  */
  /* ------------------------------------------------------------------ */

  const bodyMat = new THREE.MeshBasicMaterial({
    color: 0x14110f,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const edgeMat = new THREE.MeshBasicMaterial({
    color: 0x2a2233,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const volumes = (lane.volumes || []).map((v) => {
    const g = new THREE.Group();
    const yaw = Math.atan2(v.dx, v.dz);

    const body = new THREE.Mesh(new THREE.BoxGeometry(LANE.laneHalfWidth * 2, 2.6, 1), bodyMat);
    body.position.y = 1.3;
    g.add(body);

    const edge = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE.laneHalfWidth * 2, 2.6),
      edgeMat
    );
    edge.position.y = 1.3;
    g.add(edge);

    g.position.set(v.x, padY + 0.04, v.z);
    g.rotation.y = yaw;
    scene.add(g);

    const vol = { ...v, front: 0, g, body, edge };
    placeVolume(vol);
    return vol;
  });

  // the body stretches from the volume's origin out to its front, and the
  // front edge is a hard violet plate the player can see and walk into
  function placeVolume(v) {
    const f = Math.max(v.front, 0.0001);
    v.body.scale.z = f;
    v.body.position.z = f / 2;
    v.edge.position.z = f;
    v.g.visible = v.front > 0.01;
  }

  // the volume's front recedes while a lit lamp stands inside its radius
  function litLampNear(x, z, radius) {
    return volumeLit(planted, x, z, radius);
  }

  /* ------------------------------------------------------------------ */
  /* the wick fonts: the only place oil comes from                       */
  /* ------------------------------------------------------------------ */

  function nearestFont(pt) {
    let best = null;
    let bd = WICK.refillRange;
    for (const f of fonts) {
      const d = Math.hypot(pt.x - f.x, pt.z - f.z);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  // the draw: a key press at a wick font adds 20 oil, then locks out for 3 s
  function drawOil() {
    if (refillCool > 0 || snuffT > 0 || state?.driving) return false;
    const font = nearestFont(getPlayer().translation());
    if (!font) return false;
    if (oil >= WICK.oilCap) return false;
    refillCool = WICK.refillCooldown;
    addOil(WICK.refillAmount);
    if (sfx?.pickup) sfx.pickup();
    return true;
  }

  // the drip: standing at a wick font fills the reserve slowly, no key needed
  function drip(dt) {
    if (!fonts.length || oil >= WICK.oilCap) return;
    const pt = getPlayer().translation();
    for (const f of fonts) {
      if (Math.hypot(pt.x - f.x, pt.z - f.z) <= WICK.dripRange) {
        addOil(WICK.dripRate * dt);
        return;
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* planting: a 0.35 s hold on a dead post                              */
  /* ------------------------------------------------------------------ */

  function nearestPost(pt) {
    let best = null;
    let bd = LANE.plantRange;
    for (const post of posts) {
      if (post.lit) continue;
      const d = Math.hypot(pt.x - post.x, pt.z - post.z);
      if (d < bd) {
        bd = d;
        best = post;
      }
    }
    return best;
  }

  // called on the plant key's keydown and on the touch plant button
  function beginPlant() {
    if (state?.driving || snuffT > 0) return;
    const post = nearestPost(getPlayer().translation());
    if (!post) return;
    holding = true;
    holdT = 0;
    holdPost = post;
  }

  function completePlant() {
    const post = holdPost;
    holdPost = null;
    if (!post || post.lit) return;
    if (oil < WICK.plantCost) return;
    setOil(oil - WICK.plantCost);
    post.lit = true;
    post.lamp = buildLamp(post.x, post.z, {
      y: padY,
      burn: WICK.burnTime,
      track: false,
      color: 0xffb65c,
      intensity: 6,
      distance: 14,
    });
    planted.push(post.lamp);
    hinted = true; // the first lamp is lit: the lane's first-step hint is done
    if (sfx?.ignite) sfx.ignite();
    else if (sfx?.pickup) sfx.pickup();
    hapticPlant();
  }

  /* ------------------------------------------------------------------ */
  /* being hit, being snuffed                                            */
  /* ------------------------------------------------------------------ */

  function hit(v, fx, fz, pt) {
    hitCool = WICK.hitCooldown;
    setOil(oil - WICK.hitCost);

    let ax = pt.x - fx;
    let az = pt.z - fz;
    let len = Math.hypot(ax, az);
    if (len < 1e-3) {
      ax = -v.dx;
      az = -v.dz;
      len = 1;
    }
    ax /= len;
    az /= len;
    const speed = WICK.hitPush / WICK.pushTime;
    push = { vx: ax * speed, vz: az * speed, t: WICK.pushTime };
    if (sfx?.hurt) sfx.hurt();
    hapticHit();
  }

  function respawn() {
    snuffT = 0;
    holding = false;
    holdPost = null;
    push = null;
    hitCool = 0;
    for (const post of posts) {
      post.lit = false;
      post.lamp = null;
    }
    planted.length = 0;
    if (extinguishAll) extinguishAll();
    for (const v of volumes) {
      v.front = 0;
      placeVolume(v);
    }
    setOil(WICK.respawnOil);
    getPlayer().setTranslation(
      { x: lane.gate.x, y: padY + 1.1, z: lane.gate.z },
      true
    );
  }

  /* ------------------------------------------------------------------ */
  /* the lore card at the landmark                                       */
  /* ------------------------------------------------------------------ */

  function updateLore(dt) {
    const pt = getPlayer().translation();
    const d = Math.hypot(pt.x - lane.landmark.x, pt.z - lane.landmark.z);
    if (d < LANE.loreRange && !loreShown) {
      loreShown = true;
      if (noteTitle) noteTitle.textContent = LANE_LORE.title;
      if (noteText) noteText.textContent = `${LANE_LORE.note}\n\n${LANE_LORE.station}`;
      if (notePanel) notePanel.classList.remove("hidden");
      loreT = 14;
    }
    if (loreT > 0) {
      loreT -= dt;
      if (loreT <= 0 && notePanel) notePanel.classList.add("hidden");
    }
  }

  /* ------------------------------------------------------------------ */
  /* the prompt: what E does here, and where the lane is                 */
  /* ------------------------------------------------------------------ */

  // loop.js writes the prompt for stations and the car before this runs, so
  // anything written here wins for the frame; when the lane has nothing to
  // say it leaves the element alone rather than hiding what the loop wrote
  function updatePrompt() {
    if (!promptEl || state?.driving || state?.nearStation || state?.nearCar) return;
    const pt = getPlayer().translation();
    const font = nearestFont(pt);
    const post = nearestPost(pt);
    let text = null;
    if (font) text = `E — draw oil at the wick font`;
    else if (post) {
      text =
        oil >= WICK.plantCost
          ? `E — light this post (${WICK.plantCost} oil)`
          : `No oil — draw some at a wick font`;
    } else if (!hinted && inLaneWedge(pt.x, pt.z)) text = FIRST_STEPS.lane;
    if (!text) return;
    promptEl.textContent = text;
    promptEl.classList.remove("hidden");
  }

  /* ------------------------------------------------------------------ */
  /* the frame tick                                                      */
  /* ------------------------------------------------------------------ */

  function update(dt) {
    if (updateLamps) updateLamps(dt);

    if (holding) {
      holdT += dt;
      if (holdT >= WICK.holdTime) {
        holding = false;
        completePlant();
      }
    }

    if (refillCool > 0) refillCool -= dt;

    if (push) {
      const step = Math.min(dt, push.t);
      const cur = getPlayer().translation();
      getPlayer().setTranslation(
        { x: cur.x + push.vx * step, y: cur.y, z: cur.z + push.vz * step },
        true
      );
      push.t -= step;
      if (push.t <= 0) push = null;
    }

    if (hitCool > 0) hitCool -= dt;

    if (snuffT > 0) {
      snuffT -= dt;
      if (snuffT <= 0) respawn();
    }

    for (const v of volumes) {
      v.front = stepFront(v.front, dt, litLampNear(v.x, v.z));
      placeVolume(v);

      if (snuffT > 0 || v.front <= 0.01) continue;
      const fx = v.x + v.dx * v.front;
      const fz = v.z + v.dz * v.front;
      const pt = getPlayer().translation();
      if (hitCool <= 0 && Math.hypot(pt.x - fx, pt.z - fz) < WICK.hitRadius) {
        hit(v, fx, fz, pt);
      }
    }

    // out of oil: a 1.0 s fade, then the gate and 20 oil. This is read before
    // the drip, so standing at a font with an empty reserve still snuffs you
    // rather than rescuing you a hundredth of an oil at a time
    if (oil <= 0 && snuffT <= 0) snuffT = WICK.snuffTime;

    drip(dt);

    updateLore(dt);
    updatePrompt();
    return oil;
  }

  setOil(oil);

  return {
    update,
    beginPlant,
    drawOil,
    addOil,
    getOil: () => oil,
    get oil() {
      return oil;
    },
    get snuffed() {
      return snuffT > 0;
    },
    posts,
    fonts,
    planted,
    volumes,
  };
}
