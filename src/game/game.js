// ---------------------------------------------------------------------------
// The game: the six stones, the patrol bots, the gate and the sentinel, the
// powers they unlock, the timer, the HUD counters and win(). createGame(scene,
// deps) builds the meshes and the colliders and hands back the state the rest
// of the game reads.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { mulberry32, worldSeed, STATIONS, POWERS } from "../config.js";
import { blip } from "../audio.js";
import { hapticHit } from "../ui/haptics.js";

// M3 — the jump input buffer, in ms. A jump pressed while the hero is still in
// the air is remembered for this long and spent the moment the hero lands, so
// a press up to 200 ms early still jumps; a press older than that is dropped
// rather than turning into a surprise hop. 200 ms is about twelve frames at
// 60 fps — roughly the window in which a player still feels the press as
// "this one".
export const JUMP_BUFFER_MS = 200;

export function createGame(scene, deps) {
  const {
    world,
    RAPIER,
    camera,
    state,
    sfx,
    ghost,
    noteItems,
    plaza,
    skyState,
    setWindLevel,
    setRainLevel,
    rainGeo,
    driftSnow,
    driftRain,
    updateLightning,
    updateClouds,
    getPlayer,
    getCharCtrl,
    getWeather,
    save,
  } = deps;

  /* ------------------------------------------------------------------ */
  /* Game: stones, powers, patrols, the sentinel, the timer              */
  /* ------------------------------------------------------------------ */

  const hud = {
    stones: document.getElementById("stat-stones"),
    time: document.getElementById("stat-time"),
    best: document.getElementById("stat-best"),
    health: document.getElementById("health-bar"),
    objective: document.getElementById("objective"),
    victory: document.getElementById("victory"),
    victoryStats: document.getElementById("victory-stats"),
  };

  const game = {
    stones: 0,
    total: 6,
    health: 100,
    started: false,
    startAt: 0,
    finishAt: 0,
    finished: false,
    // the best time-trial lives in the save file (src/game/save.js)
    best: save ? save.data.best : 0,
    gateOpen: false,
    lastHurt: -10,
    blastReady: 0,
    dashReady: 0,
    dashUntil: 0,
    portalReady: 0,
    shieldReadyAt: Infinity,
  };

  state.game = game;

  /* ---- sound: small WebAudio synth, no files ---- */

  /* ---- the six stones ---- */

  // six stones round the plaza, placed from the world seed
  const STONE_SPOTS = [];
  {
    const sr = mulberry32(worldSeed + 17);
    const base = sr() * Math.PI * 2;
    for (let i = 0; i < 6; i++) {
      const a = base + (i / 6) * Math.PI * 2 + (sr() - 0.5) * 0.55;
      const r = 13 + sr() * 12;
      STONE_SPOTS.push([Math.cos(a) * r, 1.4, Math.sin(a) * r]);
    }
  }

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0xffd166),
    emissiveIntensity: 3.2,
  });

  const stones = [];
  for (const [x, y, z] of STONE_SPOTS) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), stoneMat);
    g.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.05, 8, 32),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0xffd166),
        emissiveIntensity: 2.2,
      })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const stoneLight = new THREE.PointLight(0xffd166, 12, 12, 2);
    stoneLight.userData.pointLightRole = "stone";
    g.add(stoneLight);
    g.position.set(x, y, z);
    scene.add(g);
    stones.push({
      group: g,
      core,
      ring,
      light: stoneLight,
      taken: false,
      pos: new THREE.Vector3(x, y, z),
    });
  }

  /* ---- patrol bots ---- */

  const bots = [];
  const botMat = new THREE.MeshStandardMaterial({
    color: 0x0b1410,
    metalness: 0.7,
    roughness: 0.4,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 0.8,
  });
  const botEyeMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0xff2d55),
    emissiveIntensity: 4,
  });

  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), botMat));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), botEyeMat);
    eye.position.set(0, 0.1, 0.5);
    g.add(eye);
    scene.add(g);
    bots.push({
      group: g,
      angle: (i / 4) * Math.PI * 2,
      radius: 13 + i * 3,
      speed: 0.22 + i * 0.05,
      height: 1.3,
      dead: false,
      respawnAt: 0,
    });
  }

  /* ---- the gate and the sentinel ---- */

  const gate = new THREE.Mesh(
    new THREE.BoxGeometry(16, 7, 0.6),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xffb347),
      emissiveIntensity: 2.4,
      transparent: true,
      opacity: 0.7,
    })
  );
  gate.position.set(0, 3.5, -50);
  scene.add(gate);

  const gateCollider = world.createCollider(
    RAPIER.ColliderDesc.cuboid(8, 3.5, 0.4).setTranslation(0, 3.5, -50)
  );

  const sentinel = new THREE.Group();
  sentinel.add(
    new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.2, 1),
      new THREE.MeshStandardMaterial({
        color: 0x0a1410,
        metalness: 0.8,
        roughness: 0.3,
        emissive: new THREE.Color(0xff5a3c),
        emissiveIntensity: 0.7,
      })
    )
  );
  const sentinelEye = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xff5a3c),
      emissiveIntensity: 5,
    })
  );
  sentinelEye.position.set(0, 0, 2);
  sentinel.add(sentinelEye);
  const sentinelRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.1, 8, 48),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xff5a3c),
      emissiveIntensity: 2.2,
    })
  );
  sentinelRing.rotation.x = Math.PI / 2;
  sentinel.add(sentinelRing);
  const sentinelLight = new THREE.PointLight(0xff5a3c, 0, 30, 2);
  sentinelLight.userData.pointLightRole = "sentinel";
  sentinel.add(sentinelLight);
  sentinel.position.set(0, 5, -56);
  sentinel.visible = false;
  scene.add(sentinel);

  let sentinelActive = false;
  let sentinelShotTimer = 3;
  let sentinelChargeTimer = 9;
  let sentinelCharge = 0;

  // glowing bolts the sentinel fires at you
  const sentinelShots = [];
  {
    const shotGeo = new THREE.SphereGeometry(0.32, 10, 8);
    const shotMat = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xff5a3c),
      emissiveIntensity: 4,
    });
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(shotGeo, shotMat);
      mesh.visible = false;
      scene.add(mesh);
      sentinelShots.push({ mesh, active: false, vel: new THREE.Vector3(), life: 0 });
    }
  }

  // the save store is handed in as a dep (src/game/save.js). The restore
  // itself runs once the ability buttons further down have been looked up,
  // because it syncs them.

  function fireSentinelShot() {
    const shot = sentinelShots.find((x) => !x.active);
    if (!shot) return;
    const pt = getPlayer().translation();
    shot.active = true;
    shot.life = 3;
    shot.mesh.visible = true;
    shot.mesh.position.copy(sentinel.position);
    shot.vel
      .set(pt.x - sentinel.position.x, pt.y + 0.6 - sentinel.position.y, pt.z - sentinel.position.z)
      .normalize()
      .multiplyScalar(18);
    blip(180, 0.18, "square", 0.14, 80);
  }
  let sentinelHp = 100;

  /* ---- HUD helpers ---- */

  function fmtTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60);
    const sec = total % 60;
    return `${m}:${String(sec).padStart(2, "0")}`;
  }

  let lastHudKey = "";

  function updateHud() {
    const ms = game.started
      ? (game.finished ? game.finishAt : performance.now()) - game.startAt
      : 0;
    const key = `${game.stones}|${Math.floor(ms / 1000)}|${Math.round(game.health)}`;
    if (key === lastHudKey) return;
    lastHudKey = key;
    hud.stones.textContent = `${game.stones} / ${game.total}`;
    hud.time.textContent = fmtTime(ms);
    hud.best.textContent = game.best ? fmtTime(game.best) : "—";
    hud.health.style.width = `${Math.max(0, game.health)}%`;
  }

  const sentinelBar = document.getElementById("sentinel-bar");
  const sentinelFill = document.getElementById("sentinel-fill");

  function updateSentinelBar() {
    if (!sentinelBar) return;
    sentinelBar.classList.toggle("hidden", !sentinelActive);
    if (sentinelActive && sentinelFill) {
      sentinelFill.style.width = `${Math.max(0, Math.min(100, sentinelHp))}%`;
    }
  }

  function setObjective(text) {
    if (hud.objective) hud.objective.textContent = text;
  }

  // the ability buttons only exist once the stone that grants them is taken
  const btnJump = document.getElementById("btn-jump");
  const btnDash = document.getElementById("btn-dash");
  const btnBlast = document.getElementById("btn-blast");

  function syncPowerButtons() {
    if (btnJump) btnJump.style.display = game.stones >= 1 ? "" : "none";
    if (btnDash) btnDash.style.display = game.stones >= 2 ? "" : "none";
    if (btnBlast) btnBlast.style.display = game.stones >= 3 ? "" : "none";
  }
  syncPowerButtons();

  // everything the restore needs — the stones, the notes, the gate, the
  // sentinel and the ability buttons — is declared by now
  restoreProgress();

  /* ---- damage, pickup, powers ---- */

  function hurt(amount) {
    if (game.finished) return;
    const now = performance.now() / 1000;
    if (now - game.lastHurt < 0.9) return;
    game.lastHurt = now;

    // the Aegis shield (stone six) eats one hit, then recharges for 8 s
    if (game.shieldReadyAt !== undefined && game.shieldReadyAt <= now) {
      game.shieldReadyAt = now + 8;
      sfx.dash();
      setObjective("Aegis shield absorbed the hit — recharging");
      return;
    }

    game.health -= amount;
    state.shake = 0.3;
    sfx.hurt();
    hapticHit();
    if (game.health <= 0) {
      game.health = 100;
      getPlayer().setTranslation({ x: 0, y: 1.1, z: 12 }, true);
      setObjective("You were overwhelmed — back at the plaza");
    }
  }

  const burstRing = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 0.85, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  burstRing.rotation.x = -Math.PI / 2;
  burstRing.visible = false;
  scene.add(burstRing);
  let burstT = 0;

  function burstAt(x, y, z, color) {
    burstRing.position.set(x, y, z);
    burstRing.material.color.setHex(color);
    burstRing.scale.setScalar(1);
    burstRing.material.opacity = 0.55;
    burstRing.visible = true;
    burstT = 0.7;
  }

  function saveProgress() {
    if (!save) return;
    // the store owns the version field, the safe parse and the try/catch
    save.patch({
      stones: stones.map((st) => st.taken),
      notes: noteItems.map((n) => n.taken),
      best: game.best,
    });
  }

  function restoreProgress() {
    if (!save) return;
    // the store already parsed, version-checked and defaulted this
    const data = save.data;
    const anyStone = data.stones.some(Boolean);
    const anyNote = data.notes.some(Boolean);
    if (!anyStone && !anyNote) return; // a fresh profile

    stones.forEach((st, i) => {
      if (!data.stones[i]) return;
      st.taken = true;
      st.core.visible = false;
      st.ring.visible = false;
      st.light.intensity = 0;
    });
    data.notes.forEach((taken, i) => {
      if (taken && noteItems[i]) {
        noteItems[i].taken = true;
        noteItems[i].group.visible = false;
      }
    });

    game.stones = stones.filter((st) => st.taken).length;
    syncPowerButtons();

    if (game.stones >= game.total) {
      game.gateOpen = true;
      gate.visible = false;
      world.removeCollider(gateCollider, true);
      sentinelActive = true;
      sentinel.visible = true;
      sentinelLight.intensity = 40;
      setObjective("Destroy the sentinel at the castle");
    } else if (game.stones > 0) {
      setObjective(`Stone ${game.stones}/6 — unlocked: ${POWERS[game.stones - 1]}`);
    }
  }

  function collectStone(s) {
    s.taken = true;
    // hide the meshes but keep the light in the scene: removing a light makes
    // three.js recompile every shader, which was the hitch on pickup
    s.core.visible = false;
    s.ring.visible = false;
    s.light.intensity = 0;
    game.stones += 1;
    sfx.pickup();
    syncPowerButtons();
    burstAt(s.pos.x, 0.4, s.pos.z, 0xffd166);

    if (game.stones >= game.total) {
      game.gateOpen = true;
      gate.visible = false;
      world.removeCollider(gateCollider, true);
      sentinelActive = true;
      sentinel.visible = true;
      sentinelLight.intensity = 40;
      sfx.sentinel();
      game.shieldReadyAt = performance.now() / 1000;
      setObjective("Aegis shield armed — destroy the sentinel at the castle");
    } else {
      setObjective(`Stone ${game.stones}/6 — unlocked: ${POWERS[game.stones - 1]}`);
    }
    saveProgress();
  }

  // M3: the timestamp (performance.now() ms) of a jump pressed while airborne,
  // or null when nothing is waiting. Spent by consumeJumpBuffer on landing.
  let jumpBufferedAt = null;

  function jump() {
    if (game.stones < 1 || state.driving) return;
    if (!getCharCtrl().computedGrounded()) {
      // M3: still in the air. Remember when the press came in; updateGame
      // spends it on landing if the press is younger than JUMP_BUFFER_MS.
      jumpBufferedAt = performance.now();
      return;
    }
    jumpBufferedAt = null;
    state.vy = 12.5;
    sfx.jump();
  }

  // the buffer's other half: a pending press is spent the first frame the hero
  // is on the ground again, and dropped once it is older than the window
  function consumeJumpBuffer() {
    if (jumpBufferedAt === null) return;
    if (performance.now() - jumpBufferedAt > JUMP_BUFFER_MS) {
      jumpBufferedAt = null;
      return;
    }
    if (game.stones < 1 || state.driving) return;
    if (!getCharCtrl().computedGrounded()) return;
    jumpBufferedAt = null;
    state.vy = 12.5;
    sfx.jump();
  }

  function dash() {
    if (game.stones < 2 || state.driving) return;
    const now = performance.now() / 1000;
    if (now < game.dashReady) return;
    game.dashReady = now + 1.2;
    game.dashUntil = now + 0.3;
    sfx.dash();
  }

  function blast() {
    if (game.stones < 3 || game.finished) return;
    const now = performance.now() / 1000;
    if (now < game.blastReady) return;
    game.blastReady = now + 0.55;
    sfx.blast();

    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone();

    if (sentinelActive) {
      const to = sentinel.position.clone().sub(origin);
      const dist = to.length();
      if (dist < 45 && to.normalize().dot(dir) > 0.82) {
        sentinelHp -= 25;
        sentinelEye.material.emissiveIntensity = 9;
        setTimeout(() => {
          sentinelEye.material.emissiveIntensity = 5;
        }, 120);
        if (sentinelHp <= 0) win();
      }
    }

    for (const b of bots) {
      if (b.dead) continue;
      const to = b.group.position.clone().sub(origin);
      const dist = to.length();
      if (dist < 26 && to.normalize().dot(dir) > 0.8) {
        b.dead = true;
        b.group.visible = false;
        b.respawnAt = now + 9;
      }
    }
  }

  function portalHop() {
    if (game.stones < 4) return;
    const now = performance.now() / 1000;
    if (now < game.portalReady) return;
    game.portalReady = now + 3;

    const t = getPlayer().translation();
    let nearest = 0;
    let bestD = Infinity;
    STATIONS.forEach((st, i) => {
      const d = Math.hypot(t.x - st.pos[0], t.z - st.pos[2]);
      if (d < bestD) {
        bestD = d;
        nearest = i;
      }
    });
    const next = STATIONS[(nearest + 1) % STATIONS.length];
    getPlayer().setTranslation(
      { x: next.pos[0] + 2.6, y: 1.1, z: next.pos[2] + 2.6 },
      true
    );
    sfx.dash();
  }

  function win() {
    if (game.finished) return;
    game.finished = true;
    game.finishAt = performance.now();
    sentinelActive = false;
    sentinel.visible = false;
    sfx.victory();

    const ms = game.finishAt - game.startAt;
    if (!game.best || ms < game.best) {
      game.best = ms;
      if (save) save.patch({ best: ms });
      // keep this run as the ghost to race next time
      ghost.saveBest(ms);
    }
    hud.victoryStats.textContent = `Time ${fmtTime(ms)} · best ${fmtTime(game.best)}`;
    hud.victory.classList.remove("hidden");
  }

  /* ---- per-frame game update ---- */

  function updateGame(dt) {
    const t = state.clock.elapsedTime;
    const now = performance.now() / 1000;
    const pt = getPlayer().translation();

    // M3: a jump pressed just before the landing fires on the landing
    consumeJumpBuffer();

    for (const s of stones) {
      if (s.taken) continue;
      s.group.rotation.y += dt * 1.1;
      s.core.rotation.x += dt * 0.8;
      s.group.position.y = s.pos.y + Math.sin(t * 2 + s.pos.x) * 0.22;
      if (Math.hypot(pt.x - s.pos.x, pt.z - s.pos.z) < 1.9) collectStone(s);
    }

    for (const b of bots) {
      if (b.dead) {
        if (now > b.respawnAt) {
          b.dead = false;
          b.group.visible = true;
        }
        continue;
      }
      b.angle += b.speed * dt;
      const x = Math.cos(b.angle) * b.radius;
      const z = Math.sin(b.angle) * b.radius;
      b.group.position.set(x, b.height + Math.sin(t * 3 + b.angle) * 0.12, z);
      b.group.rotation.y = -b.angle;
      if (Math.hypot(pt.x - x, pt.z - z) < 1.5) hurt(12);
    }

    if (sentinelActive) {
      sentinel.position.y = 5 + Math.sin(t * 1.4) * 0.4;
      sentinel.rotation.y += dt * 0.5;
      sentinelRing.rotation.z += dt * 0.8;

      const toP = state.tmpB.set(
        pt.x - sentinel.position.x,
        0,
        pt.z - sentinel.position.z
      );
      const dist = toP.length();

      // phase two below half health: faster, charges more often, two bolts
      const enraged = sentinelHp <= 50;
      sentinelEye.material.emissiveIntensity = enraged ? 9 : 5;

      // charge: it winds up, then rushes you
      sentinelChargeTimer -= dt;
      if (sentinelChargeTimer <= 0 && dist < 45) {
        sentinelChargeTimer = enraged ? 5 : 9;
        sentinelCharge = 1.1;
        sfx.sentinel();
      }
      if (sentinelCharge > 0) sentinelCharge -= dt;

      const chaseSpeed = sentinelCharge > 0 ? 13 : enraged ? 5 : 3.2;
      if (dist < 70 && dist > 3.4) {
        toP.normalize();
        sentinel.position.x += toP.x * chaseSpeed * dt;
        sentinel.position.z += toP.z * chaseSpeed * dt;
      }
      if (dist < 3.4) hurt(14);

      // a bolt every few seconds
      sentinelShotTimer -= dt;
      if (sentinelShotTimer <= 0 && dist < 45) {
        sentinelShotTimer = enraged ? 1.7 : 2.6;
        fireSentinelShot();
        if (enraged) fireSentinelShot();
      }
    }

    // bolts in flight
    for (const shot of sentinelShots) {
      if (!shot.active) continue;
      shot.life -= dt;
      shot.mesh.position.addScaledVector(shot.vel, dt);
      const d = Math.hypot(
        shot.mesh.position.x - pt.x,
        shot.mesh.position.y - (pt.y + 0.6),
        shot.mesh.position.z - pt.z
      );
      if (d < 1.2) {
        hurt(10);
        shot.active = false;
        shot.mesh.visible = false;
      } else if (shot.life <= 0) {
        shot.active = false;
        shot.mesh.visible = false;
      }
    }

    if (burstT > 0) {
      burstT -= dt;
      const p = 1 - Math.max(burstT, 0) / 0.7;
      burstRing.scale.setScalar(1 + p * 2.4);
      burstRing.material.opacity = Math.max(0, 0.55 * (1 - p));
      if (burstT <= 0) burstRing.visible = false;
    }

    const rainCount =
      getWeather() === 1 ? 520 : getWeather() === 2 ? 900 : getWeather() === 3 ? 160 : 0;
    rainGeo.setDrawRange(0, rainCount * 2);

    // weather tweaks the light: thicker fog, wet tiles, louder wind
    scene.fog.density =
      skyState.fogBase *
      (getWeather() === 3 ? 2.8 : getWeather() === 1 || getWeather() === 2 ? 1.3 : 1);
    if (getWeather() === 1 || getWeather() === 2) {
      plaza.material.roughness += (0.16 - plaza.material.roughness) * Math.min(1, dt * 2);
    } else {
      plaza.material.roughness += (0.45 - plaza.material.roughness) * Math.min(1, dt * 2);
    }
    setWindLevel(getWeather() === 2 ? 0.14 : getWeather() === 1 ? 0.09 : 0.045, dt);
    setRainLevel(getWeather() === 2 ? 1 : getWeather() === 1 ? 0.55 : 0, dt);
    driftSnow(dt, state.clock.elapsedTime);
    updateLightning(dt);
    updateClouds(dt);
    driftRain(dt);
    updateHud();
  }

  return {
    game,
    stones,
    sentinel,
    gate,
    burstAt,
    hurt,
    jump,
    dash,
    blast,
    portalHop,
    updateGame,
    updateSentinelBar,
    setObjective,
    saveProgress,
    isSentinelActive: () => sentinelActive,
  };
}
