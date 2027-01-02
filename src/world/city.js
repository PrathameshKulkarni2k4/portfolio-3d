// ---------------------------------------------------------------------------
// The city: the tower ring, the station pads, the castle, the lamps and the
// floating debris. createCity(scene) builds all of it and hands back the few
// things the rest of the game reads (the building list for colliders and the
// minimap, the glow helpers, the castle and the debris animation).
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { STATIONS, mulberry32, worldSeed } from "../config.js";

/* ---- round cobblestone floor: colour + height + normal ---- */
// Same trick as the brick walls: a flat disc with a colour map, a height map and
// a normal map generated from that height, so the light catches every joint.

export function makeCobbleTextures() {
  // One continuous radial cobble covering the whole disc: rings of small stones
  // packed from the centre out to the rim, with no square tiling.
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2;

  const colorC = document.createElement("canvas");
  colorC.width = colorC.height = size;
  const cc = colorC.getContext("2d");
  cc.fillStyle = "#0d1319"; // mortar
  cc.fillRect(0, 0, size, size);

  const heightC = document.createElement("canvas");
  heightC.width = heightC.height = size;
  const hc = heightC.getContext("2d");
  hc.fillStyle = "#161616";
  hc.fillRect(0, 0, size, size);

  const sector = (ctx, r0, r1, a0, a1) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r1, a0, a1);
    if (r0 > 0.5) ctx.arc(cx, cy, r0, a1, a0, true);
    else ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fill();
  };

  // the centre stone
  {
    const v = 68 + Math.floor(Math.random() * 26);
    cc.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
    cc.beginPath();
    cc.arc(cx, cy, 9, 0, Math.PI * 2);
    cc.fill();
    const hv = 186 + Math.floor(Math.random() * 40);
    hc.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    hc.beginPath();
    hc.arc(cx, cy, 9, 0, Math.PI * 2);
    hc.fill();
  }

  // rings of small stones out to the rim
  let r = 9;
  let ring = 0;
  while (r < R) {
    const width = 7.5 + ring * 0.3;
    const r1 = Math.min(r + width, R);
    const mid = (r + r1) / 2;
    const n = Math.max(8, Math.round((2 * Math.PI * mid) / 11));
    const gapR = 0.7;
    const gapA = 0.7 / Math.max(r, 8);

    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + gapA;
      const a1 = ((i + 1) / n) * Math.PI * 2 - gapA;
      const r0 = r + gapR;
      const rOut = r1 - gapR;
      if (rOut <= r0 || a1 <= a0) continue;

      const v = 60 + Math.floor(Math.random() * 32);
      cc.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
      sector(cc, r0, rOut, a0, a1);

      const hv = 178 + Math.floor(Math.random() * 46);
      hc.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      sector(hc, r0, rOut, a0, a1);
    }

    r = r1;
    ring += 1;
  }

  // the name, carved into the paving: dark on the colour map, low on the
  // height map, so the light catches the groove
  const carveArc = (ctx, text, radius, centre, fontSize, colour, flip) => {
    ctx.save();
    ctx.fillStyle = colour;
    ctx.font = `bold ${fontSize}px Georgia, "Times New Roman", serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const step = ((flip ? -1 : 1) * fontSize * 0.92) / radius;
    let a = centre - ((text.length - 1) * step) / 2;

    for (const ch of text) {
      ctx.save();
      ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2));
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      a += step;
    }
    ctx.restore();
  };

  carveArc(cc, "PRATHAMESH KULKARNI", R * 0.66, -Math.PI / 2, 34, "#080c10");
  carveArc(hc, "PRATHAMESH KULKARNI", R * 0.66, -Math.PI / 2, 34, "#0a0a0a");

  carveArc(cc, "DOOMSDAY 3D PORTFOLIO", R * 0.34, Math.PI / 2, 20, "#0a0e13", true);
  carveArc(hc, "DOOMSDAY 3D PORTFOLIO", R * 0.34, Math.PI / 2, 20, "#0c0c0c", true);

  // normal map from the height canvas (sobel)
  const hdata = hc.getImageData(0, 0, size, size).data;
  const normalC = document.createElement("canvas");
  normalC.width = normalC.height = size;
  const nc = normalC.getContext("2d");
  const nimg = nc.createImageData(size, size);
  const H = (x, y) =>
    hdata[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = H(x + 1, y) - H(x - 1, y);
      const dy = H(x, y + 1) - H(x, y - 1);
      const k = 1.8;
      let nx = -dx * k;
      let ny = -dy * k;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * size + x) * 4;
      nimg.data[i] = (nx * 0.5 + 0.5) * 255;
      nimg.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      nimg.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      nimg.data[i + 3] = 255;
    }
  }
  nc.putImageData(nimg, 0, 0);

  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  return {
    map: tex(colorC, true),
    normalMap: tex(normalC, false),
    bumpMap: tex(heightC, false),
  };
}

export function createCity(scene, setLoading) {
  /* ------------------------------------------------------------------ */
  /* Buildings ring                                                      */
  /* ------------------------------------------------------------------ */

  function makeWindowTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 128, 256);

    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 8; x++) {
        const r = Math.random();
        if (r < 0.42) {
          const warm = Math.random() < 0.78;
          const a = 0.3 + Math.random() * 0.55;
          ctx.fillStyle = warm
            ? `rgba(255, 214, 150, ${a})`
            : `rgba(170, 220, 255, ${a})`;
          ctx.fillRect(x * 16 + 4, y * 16 + 4, 9, 9);
        }
      }
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  const windowTexture = makeWindowTexture();


  /* ------------------------------------------------------------------ */

  const buildings = [];
  const rng = mulberry32(worldSeed);

  /* ---- procedural brick set: colour + normal + height ---- */
  // The walls are flat boxes; the normal and height maps are what make them read
  // as brick when the light rakes across them.

  function makeBrickTextures() {
    const size = 256;
    const rows = 8;
    const cols = 4;
    const bh = size / rows;
    const bw = size / cols;

    const heightCanvas = document.createElement("canvas");
    heightCanvas.width = heightCanvas.height = size;
    const hx = heightCanvas.getContext("2d");
    hx.fillStyle = "#202020"; // mortar sits low
    hx.fillRect(0, 0, size, size);

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cx = colorCanvas.getContext("2d");
    cx.fillStyle = "#161b22";
    cx.fillRect(0, 0, size, size);

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw / 2);
      for (let c = -1; c < cols; c++) {
        const x = c * bw + offset + 2;
        const y = r * bh + 2;
        const w = bw - 4;
        const h = bh - 4;

        hx.fillStyle = "#c8c8c8";
        hx.fillRect(x, y, w, h);

        const v = 44 + Math.floor(Math.random() * 26);
        cx.fillStyle = `rgb(${v}, ${v + 6}, ${v + 14})`;
        cx.fillRect(x, y, w, h);
        cx.fillStyle = "rgba(255,255,255,0.05)";
        cx.fillRect(x, y, w, 2);
      }
    }

    // normal map straight from the height canvas (sobel)
    const hdata = hx.getImageData(0, 0, size, size).data;
    const normalCanvas = document.createElement("canvas");
    normalCanvas.width = normalCanvas.height = size;
    const nx = normalCanvas.getContext("2d");
    const nimg = nx.createImageData(size, size);
    const H = (x, y) =>
      hdata[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = H(x + 1, y) - H(x - 1, y);
        const dy = H(x, y + 1) - H(x, y - 1);
        const k = 2.4;
        let nxv = -dx * k;
        let nyv = -dy * k;
        let nzv = 1;
        const len = Math.hypot(nxv, nyv, nzv);
        nxv /= len;
        nyv /= len;
        nzv /= len;
        const i = (y * size + x) * 4;
        nimg.data[i] = (nxv * 0.5 + 0.5) * 255;
        nimg.data[i + 1] = (nyv * 0.5 + 0.5) * 255;
        nimg.data[i + 2] = (nzv * 0.5 + 0.5) * 255;
        nimg.data[i + 3] = 255;
      }
    }
    nx.putImageData(nimg, 0, 0);

    const tex = (canvas, srgb) => {
      const t = new THREE.CanvasTexture(canvas);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };

    return {
      map: tex(colorCanvas, true),
      normalMap: tex(normalCanvas, false),
      bumpMap: tex(heightCanvas, false),
    };
  }

  const brick = makeBrickTextures();
  for (const t of [brick.map, brick.normalMap, brick.bumpMap]) t.repeat.set(2, 3);

  const towerStone = new THREE.MeshStandardMaterial({
    color: 0xb9c4cf,
    roughness: 0.9,
    metalness: 0.1,
    map: brick.map,
    normalMap: brick.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    bumpMap: brick.bumpMap,
    bumpScale: 0.4,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x121a22,
    roughness: 0.8,
    metalness: 0.2,
  });

  const towerSpecs = [];
  for (let i = 0; i < 46; i++) {
    const angle = (i / 46) * Math.PI * 2 + rng() * 0.25;
    const radius = 22 + rng() * 22;
    const w = 3.2 + rng() * 3.6;
    const d = 3.2 + rng() * 3.6;
    const h = 7 + rng() * 22;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const tierH = h > 16 ? 2.5 + rng() * 3 : 0;
    const top = h + tierH;
    const mastH = 3 + rng() * 4;
    towerSpecs.push({ x, z, w, d, h, tierH, top, mastH, i });
    buildings.push({ x, z, w, d, h });
  }

  {
    const dummy = new THREE.Object3D();

    // one shared facade material for every tower (window map, fixed repeat)
    windowTexture.repeat.set(2, 4);
    const facade = new THREE.MeshStandardMaterial({
      color: 0xc8d2dc,
      roughness: 0.82,
      metalness: 0.12,
      map: brick.map,
      normalMap: brick.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      bumpMap: brick.bumpMap,
      bumpScale: 0.45,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.85,
      emissiveMap: windowTexture,
    });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
    const sphereGeo = new THREE.SphereGeometry(1, 8, 6);

    const make = (geo, mat, count) => {
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };

    const place = (mesh, index, x, y, z, sx, sy, sz, ry = 0) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    };

    const n = towerSpecs.length;
    const shafts = make(boxGeo, facade, n);
    const plinths = make(boxGeo, towerStone, n);
    const cornices = make(boxGeo, towerStone, n);
    const roofs = make(boxGeo, roofMat, n);
    const masts = make(cylinderGeo, roofMat, n);

    const tiers = make(
      boxGeo,
      facade,
      towerSpecs.filter((t) => t.tierH > 0).length
    );
    let ti = 0;

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xff5a3c),
      emissiveIntensity: 3.5,
    });
    const beacons = make(sphereGeo, beaconMat, n);

    const bandSpecs = towerSpecs.filter((t) => t.i % 3 === 0);
    const bandAmber = make(
      boxGeo,
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0xffc27a),
        emissiveIntensity: 1.4,
      }),
      bandSpecs.filter((t) => t.i % 2).length
    );
    const bandCyan = make(
      boxGeo,
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0x7dd3fc),
        emissiveIntensity: 1.4,
      }),
      bandSpecs.filter((t) => !(t.i % 2)).length
    );
    let ba = 0;
    let bc = 0;

    for (let k = 0; k < n; k++) {
      const t = towerSpecs[k];
      place(shafts, k, t.x, t.h / 2, t.z, t.w, t.h, t.d);
      place(plinths, k, t.x, 1.1, t.z, t.w + 1.1, 2.2, t.d + 1.1);
      place(cornices, k, t.x, t.h - 0.5, t.z, t.w + 0.5, 0.45, t.d + 0.5);
      place(roofs, k, t.x, t.top + 0.55, t.z, t.w * 0.45, 1.1, t.d * 0.45);
      place(masts, k, t.x, t.top + 1.1 + t.mastH / 2, t.z, 0.06, t.mastH, 0.06);
      place(beacons, k, t.x, t.top + 1.1 + t.mastH, t.z, 0.11, 0.11, 0.11);

      if (t.tierH > 0) {
        place(tiers, ti++, t.x, t.h + t.tierH / 2, t.z, t.w * 0.72, t.tierH, t.d * 0.72);
      }

      if (t.i % 3 === 0) {
        if (t.i % 2) place(bandAmber, ba++, t.x, t.h - 1.4, t.z, t.w + 0.08, 0.12, t.d + 0.08);
        else place(bandCyan, bc++, t.x, t.h - 1.4, t.z, t.w + 0.08, 0.12, t.d + 0.08);
      }
    }

    for (const m of [shafts, plinths, cornices, roofs, masts, tiers, beacons, bandAmber, bandCyan]) {
      m.instanceMatrix.needsUpdate = true;
    }
  }

  setLoading(45, "Raising the towers…");

  /* ------------------------------------------------------------------ */
  /* Station pads                                                        */
  /* ------------------------------------------------------------------ */

  function makeGlowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.5)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  const glowTexture = makeGlowTexture();

  // a flat glow lying on the floor, reading as a wet reflection of the light above
  function addLightPool(x, z, color, size, opacity) {
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: glowTexture,
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.05, z);
    pool.scale.set(size, size, 1);
    scene.add(pool);
    return pool;
  }

  function addGlow(x, y, z, color, size, opacity = 0.8) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(size, size, 1);
    scene.add(sprite);
    return sprite;
  }

  function makeLabel(text) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.font = "600 56px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e0e7ff";
    ctx.fillText(text, 256, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    sprite.scale.set(5.2, 1.3, 1);
    return sprite;
  }

  for (const st of STATIONS) {
    const [x, , z] = st.pos;

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.7, 0.12, 40),
      new THREE.MeshStandardMaterial({
        color: 0x0a0c14,
        emissive: new THREE.Color(st.color),
        emissiveIntensity: 0.3,
      })
    );
    pad.position.set(x, 0.06, z);
    scene.add(pad);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.04, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(st.color),
        emissiveIntensity: 1.1,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.5, z);
    scene.add(ring);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(st.color),
        emissiveIntensity: 0.8,
      })
    );
    pillar.position.set(x, 1.6, z);
    scene.add(pillar);

    const label = makeLabel(st.label);
    label.position.set(x, 3.9, z);
    scene.add(label);

    const light = new THREE.PointLight(st.color, 9, 18, 2);
    light.position.set(x, 3.2, z);
    light.userData.pointLightRole = "station";
    scene.add(light);

    addGlow(x, 1.2, z, st.color, 7, 0.5);
    addLightPool(x, z, st.color, 10, 0.28);

    st.mesh = pad;
  }

  setLoading(60, "Setting the stations…");

  /* ------------------------------------------------------------------ */
  /* The castle, the lamps and the floating debris                       */
  /* ------------------------------------------------------------------ */

  function buildDoomCastle() {
    const g = new THREE.Group();

    const winTex = windowTexture.clone();
    winTex.needsUpdate = true;
    winTex.repeat.set(6, 6);

    // the castle stone uses the same brick set as the towers, tiled finer
    const castleMap = brick.map.clone();
    const castleNormal = brick.normalMap.clone();
    const castleBump = brick.bumpMap.clone();
    for (const t of [castleMap, castleNormal, castleBump]) {
      t.needsUpdate = true;
      t.repeat.set(7, 7);
    }

    const stone = new THREE.MeshStandardMaterial({
      color: 0xc4ccd6,
      roughness: 0.85,
      metalness: 0.15,
      map: castleMap,
      normalMap: castleNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      bumpMap: castleBump,
      bumpScale: 0.45,
      emissive: new THREE.Color(0x9dffc4),
      emissiveIntensity: 0.55,
      emissiveMap: winTex,
    });

    const keep = new THREE.Mesh(new THREE.BoxGeometry(26, 22, 16), stone);
    keep.position.y = 11;
    g.add(keep);

    const towers = [
      [-15, 30, 7],
      [15, 30, 7],
      [-15, 18, 5],
      [15, 18, 5],
    ];
    for (const [x, h, r] of towers) {
      for (const z of [-7, 7]) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, h, 12), stone);
        t.position.set(x, h / 2, z);
        g.add(t);

        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(r * 1.25, 7, 12),
          new THREE.MeshStandardMaterial({
            color: 0x060f0b,
            roughness: 0.5,
            metalness: 0.6,
            emissive: new THREE.Color(0x16a34a),
            emissiveIntensity: 1.1,
          })
        );
        cap.position.set(x, h + 3.5, z);
        g.add(cap);
      }
    }

    // the tall spire over the keep, with a green eye
    const spire = new THREE.Mesh(new THREE.ConeGeometry(6, 22, 8), stone);
    spire.position.y = 33;
    g.add(spire);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0xffb347),
        emissiveIntensity: 4,
      })
    );
    eye.position.set(0, 34, 6.5);
    g.add(eye);

    const glow = new THREE.PointLight(0xffb347, 90, 70, 2);
    glow.position.set(0, 24, 12);
    glow.userData.pointLightRole = "castle-glow";
    g.add(glow);

    /* ---- old-castle dressing ---- */

    // battlements along the keep roof
    const merlonGeo = new THREE.BoxGeometry(1.5, 1.8, 1.0);
    const merlonSideGeo = new THREE.BoxGeometry(1.0, 1.8, 1.5);
    for (let i = 0; i < 14; i++) {
      const x = -11.7 + i * 1.8;
      for (const z of [-7.6, 7.6]) {
        const m = new THREE.Mesh(merlonGeo, stone);
        m.position.set(x, 22.9, z);
        g.add(m);
      }
    }
    for (let i = 0; i < 8; i++) {
      const z = -6.3 + i * 1.8;
      for (const x of [-12.6, 12.6]) {
        const m = new THREE.Mesh(merlonSideGeo, stone);
        m.position.set(x, 22.9, z);
        g.add(m);
      }
    }

    // a crenellated ring round each tower top
    for (const [x, h, r] of towers) {
      for (const z of [-7, 7]) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const m = new THREE.Mesh(merlonGeo, stone);
          m.position.set(
            x + Math.cos(a) * r * 0.92,
            h + 0.9,
            z + Math.sin(a) * r * 0.92
          );
          m.rotation.y = -a;
          g.add(m);
        }
      }
    }

    // arrow slits across the keep face
    const slitMat = new THREE.MeshStandardMaterial({ color: 0x02060a, roughness: 1 });
    for (let i = -2; i <= 2; i++) {
      for (const y of [11, 16.5]) {
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.4, 0.15), slitMat);
        slit.position.set(i * 4.4, y, 8.06);
        g.add(slit);
      }
    }

    // gatehouse: two flanking turrets with a pointed roof and a lintel
    const turretRoofMat = new THREE.MeshStandardMaterial({
      color: 0x060f0b,
      roughness: 0.5,
      metalness: 0.6,
      emissive: new THREE.Color(0x16a34a),
      emissiveIntensity: 0.9,
    });
    for (const sx of [-1, 1]) {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.9, 16, 12), stone);
      turret.position.set(sx * 5.4, 8, 10.2);
      g.add(turret);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 5.5, 12), turretRoofMat);
      roof.position.set(sx * 5.4, 18.7, 10.2);
      g.add(roof);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.4, 1.6), stone);
    lintel.position.set(0, 9.4, 10.2);
    g.add(lintel);

    // the dark arch of the gate
    const arch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 7.6, 0.4), slitMat);
    arch.position.set(0, 4.4, 10.3);
    g.add(arch);

    // two torches either side of the gate
    const torchMat = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xffb347),
      emissiveIntensity: 4,
    });
    for (const sx of [-1, 1]) {
      const torch = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), torchMat);
      torch.position.set(sx * 3.2, 9.8, 11.2);
      g.add(torch);
      const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6), stone);
      bracket.position.set(sx * 3.2, 8.9, 11.2);
      g.add(bracket);
    }

    /* ---- curtain wall round the whole castle ---- */

    const wallH = 9;
    const wallT = 1.5;
    const hw = 17; // half width
    const hd = 11.5; // half depth

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, wallH, wallT), stone);
    backWall.position.set(0, wallH / 2, -hd);
    g.add(backWall);

    for (const sx of [-1, 1]) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(hw - 5.6, wallH, wallT), stone);
      seg.position.set(sx * ((hw + 5.6) / 2), wallH / 2, hd);
      g.add(seg);
    }

    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, hd * 2), stone);
      side.position.set(sx * hw, wallH / 2, 0);
      g.add(side);
    }

    // battlements along the wall tops
    const wallMerlon = new THREE.BoxGeometry(1.3, 1.4, 1.0);
    for (let i = 0; i < 18; i++) {
      const x = -hw + 1 + i * 1.95;
      for (const z of [-hd, hd]) {
        if (z === hd && Math.abs(x) < 6) continue; // leave the gate clear
        const m = new THREE.Mesh(wallMerlon, stone);
        m.position.set(x, wallH + 0.7, z);
        g.add(m);
      }
    }
    const wallMerlonSide = new THREE.BoxGeometry(1.0, 1.4, 1.3);
    for (let i = 0; i < 12; i++) {
      const z = -hd + 1 + i * 1.95;
      for (const x of [-hw, hw]) {
        const m = new THREE.Mesh(wallMerlonSide, stone);
        m.position.set(x, wallH + 0.7, z);
        g.add(m);
      }
    }

    // four corner towers with pointed roofs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.5, 15, 14), stone);
        tower.position.set(sx * hw, 7.5, sz * hd);
        g.add(tower);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.9, 6.5, 14), turretRoofMat);
        roof.position.set(sx * hw, 18.2, sz * hd);
        g.add(roof);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), torchMat);
        tip.position.set(sx * hw, 21.6, sz * hd);
        g.add(tip);
      }
    }

    // banners hanging on the keep
    const bannerMat = new THREE.MeshStandardMaterial({
      color: 0x2a0a0a,
      roughness: 0.9,
      metalness: 0.1,
      emissive: new THREE.Color(0x7f1d1d),
      emissiveIntensity: 0.6,
      side: THREE.DoubleSide,
    });
    for (const sx of [-1, 1]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6), bannerMat);
      banner.position.set(sx * 8.5, 17.5, 8.15);
      g.add(banner);
    }

    /* ---- the moat, the drawbridge, and ivy up the walls ---- */

    const moatMat = new THREE.MeshStandardMaterial({
      color: 0x07141c,
      roughness: 0.12,
      metalness: 0.9,
      transparent: true,
      opacity: 0.94,
    });
    const moat = new THREE.Mesh(new THREE.RingGeometry(19, 30, 48), moatMat);
    moat.rotation.x = -Math.PI / 2;
    moat.scale.set(1.2, 0.85, 1);
    moat.position.set(0, 0.12, 0);
    g.add(moat);

    // a low stone lip round the moat
    const lip = new THREE.Mesh(new THREE.TorusGeometry(19, 0.5, 8, 48), stone);
    lip.rotation.x = Math.PI / 2;
    lip.scale.set(1.2, 0.85, 1);
    lip.position.set(0, 0.2, 0);
    g.add(lip);

    // the drawbridge, out from the gate over the water
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x3a2414,
      roughness: 0.95,
      metalness: 0.05,
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.4, 15), woodMat);
    bridge.position.set(0, 0.55, 18);
    g.add(bridge);

    for (let i = 0; i < 9; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 1.1), woodMat);
      plank.position.set(0, 0.8, 11.5 + i * 1.6);
      g.add(plank);
    }

    // two chain posts either side of the bridge
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 3.4, 8), woodMat);
      post.position.set(sx * 2.9, 1.7, 10.9);
      g.add(post);

      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6.4, 6), stone);
      chain.position.set(sx * 2.9, 3.4, 14.2);
      chain.rotation.x = 1.35;
      g.add(chain);
    }

    // ivy and moss creeping up the curtain wall and the keep
    const ivyMat = new THREE.MeshStandardMaterial({ color: 0x1f3a1a, roughness: 1 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x2b3d1c, roughness: 1 });
    const ivyGeo = new THREE.IcosahedronGeometry(1, 0);

    for (let i = 0; i < 48; i++) {
      const side = i % 4;
      const t = Math.random();
      let x = 0;
      let z = 0;
      if (side === 0) {
        x = -hw + t * hw * 2;
        z = hd + 0.2;
      } else if (side === 1) {
        x = -hw + t * hw * 2;
        z = -hd - 0.2;
      } else if (side === 2) {
        x = hw + 0.2;
        z = -hd + t * hd * 2;
      } else {
        x = -hw - 0.2;
        z = -hd + t * hd * 2;
      }

      const blob = new THREE.Mesh(ivyGeo, i % 3 === 0 ? mossMat : ivyMat);
      const k = 0.7 + Math.random() * 1.2;
      blob.scale.set(k, k * (1.1 + Math.random()), k * 0.35);
      blob.position.set(x, 0.5 + Math.random() * 4.2, z);
      blob.rotation.y = side < 2 ? 0 : Math.PI / 2;
      g.add(blob);
    }

    for (let i = 0; i < 16; i++) {
      const blob = new THREE.Mesh(ivyGeo, i % 2 ? mossMat : ivyMat);
      const k = 0.8 + Math.random() * 1.1;
      blob.scale.set(k, k * 1.4, k * 0.4);
      blob.position.set(-12 + Math.random() * 24, 0.8 + Math.random() * 5, 8.2);
      g.add(blob);
    }

    return g;
  }

  const castle = buildDoomCastle();
  castle.position.set(0, 0, -62);
  scene.add(castle);

  // lamps round the plaza
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0xffd9a0),
    emissiveIntensity: 3.2,
  });

  // soft additive cone under each lamp so the light reads as volume
  const lampConeMat = new THREE.MeshBasicMaterial({
    color: 0xffd9a0,
    transparent: true,
    opacity: 0.022,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x0b1510, roughness: 0.6, metalness: 0.7 });

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    const x = Math.cos(a) * 19;
    const z = Math.sin(a) * 19;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.6, 8), poleMat);
    pole.position.set(x, 2.3, z);
    scene.add(pole);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), lampMat);
    bulb.position.set(x, 4.8, z);
    scene.add(bulb);

    addGlow(x, 4.8, z, 0xffd9a0, 4.2, 0.75);
    addLightPool(x, z, 0xffd9a0, 11, 0.34);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.7, 4.2, 18, 1, true),
      lampConeMat
    );
    cone.position.set(x, 2.5, z);
    scene.add(cone);

    if (i % 4 === 0) {
      const l = new THREE.PointLight(0xffd9a0, 26, 28, 2);
      l.position.set(x, 4.8, z);
      l.userData.pointLightRole = "lamp-post";
      scene.add(l);
    }
  }

  // debris drifting above the ruins
  const debris = [];
  {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x0d1a13,
      roughness: 0.9,
      metalness: 0.2,
      emissive: new THREE.Color(0x0a2a19),
      emissiveIntensity: 0.4,
    });
    for (let i = 0; i < 26; i++) {
      const size = 0.6 + Math.random() * 1.8;
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), rockMat);
      const a = Math.random() * Math.PI * 2;
      const r = 16 + Math.random() * 46;
      rock.position.set(Math.cos(a) * r, 10 + Math.random() * 26, Math.sin(a) * r);
      rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      rock.userData.spin = (Math.random() - 0.5) * 0.25;
      rock.userData.baseY = rock.position.y;
      rock.userData.phase = Math.random() * Math.PI * 2;
      scene.add(rock);
      debris.push(rock);
    }
  }

  function driftDebris(dt, t) {
    for (const r of debris) {
      r.rotation.y += r.userData.spin * dt;
      r.rotation.x += r.userData.spin * 0.5 * dt;
      r.position.y = r.userData.baseY + Math.sin(t * 0.4 + r.userData.phase) * 0.8;
    }
  }

  return {
    buildings,
    windowTexture,
    brick,
    glowTexture,
    addLightPool,
    addGlow,
    makeLabel,
    castle,
    debris,
    driftDebris,
  };
}
