// ---------------------------------------------------------------------------
// The minimap: the round canvas in the HUD corner, the marker that points at
// the nearest stone or at the sentinel, and the sizing that follows the
// device pixel ratio. DOM-only — it reaches the game through the getters
// main.js hands in, and the elements are looked up when the factory runs.
//
// Until the first note is picked up the marker points at the nearest note
// instead of the nearest stone (milestone M6): a stranger's first move should
// be a few metres away, not a walk across the plaza.
// ---------------------------------------------------------------------------

export function createMinimap(deps) {
  const {
    state,
    camera,
    STATIONS,
    getBuildings,
    getStones,
    getNotes,
    getSentinel,
    isSentinelActive,
    getPlayer,
    getCarBody,
    getLane,
  } = deps;

  const mm = document.getElementById("minimap");
  const mmCtx = mm.getContext("2d");

  function sizeMinimap() {
    const dpr = Math.min(window.devicePixelRatio, 2);
    const rect = mm.getBoundingClientRect();
    mm.width = Math.round(rect.width * dpr);
    mm.height = Math.round(rect.height * dpr);
  }
  sizeMinimap();

  const MM_RANGE = 42; // world units from the centre to the edge

  const markerEl = document.getElementById("marker");
  const markerArrow = document.getElementById("marker-arrow");
  const markerDist = document.getElementById("marker-dist");

  function updateMarker() {
    if (!markerEl) return;
    const pt = getPlayer().translation();

    let target = null;
    if (isSentinelActive()) {
      target = state.tmpB.copy(getSentinel().position);
    } else {
      // the opening objective is the nearest note; once one is in hand the
      // marker goes back to doing its old job and points at the nearest stone
      const notes = getNotes ? getNotes() : [];
      const pool = notes.length && !notes.some((n) => n.taken) ? notes : getStones();
      let best = null;
      let bd = Infinity;
      for (const s of pool) {
        if (s.taken) continue;
        const d = Math.hypot(s.pos.x - pt.x, s.pos.z - pt.z);
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      if (best) target = state.tmpB.copy(best.pos);
    }

    if (!target) {
      markerEl.classList.add("hidden");
      return;
    }
    markerEl.classList.remove("hidden");

    const dist = Math.hypot(target.x - pt.x, target.z - pt.z);
    markerDist.textContent = `${Math.round(dist)} m`;

    const v = state.tmpA.copy(target).project(camera);
    let x = v.x;
    let y = v.y;
    const behind = v.z > 1;
    if (behind) {
      x = -x;
      y = -y;
    }

    const W = window.innerWidth;
    const H = window.innerHeight;
    const onScreen = !behind && Math.abs(x) < 0.85 && Math.abs(y) < 0.8;

    if (onScreen) {
      markerEl.style.transform = `translate(${(x * 0.5 + 0.5) * W}px, ${(-y * 0.5 + 0.5) * H}px)`;
      markerArrow.style.transform = "rotate(0deg)";
      markerEl.classList.add("onscreen");
    } else {
      const ang = Math.atan2(y, x);
      const sx = W / 2 + Math.cos(ang) * W * 0.42;
      const sy = H / 2 - Math.sin(ang) * H * 0.38;
      markerEl.style.transform = `translate(${sx}px, ${sy}px)`;
      markerArrow.style.transform = `rotate(${90 - (ang * 180) / Math.PI}deg)`;
      markerEl.classList.remove("onscreen");
    }
  }

  function drawMinimap() {
    const S = mm.width;
    const k = S / (MM_RANGE * 2);
    const ctx = mmCtx;

    const p = state.driving ? getCarBody().translation() : getPlayer().translation();
    let fx;
    let fz;
    if (state.driving) {
      fx = Math.sin(state.carYaw);
      fz = Math.cos(state.carYaw);
    } else {
      camera.getWorldDirection(state.forward);
      fx = state.forward.x;
      fz = state.forward.z;
    }

    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = "rgba(8,10,18,0.78)";
    ctx.fillRect(0, 0, S, S);

    const cx = p.x;
    const cz = p.z;
    const mapX = (x) => (x - cx) * k + S / 2;
    const mapY = (z) => (z - cz) * k + S / 2;

    // buildings
    ctx.fillStyle = "rgba(120,140,190,0.22)";
    for (const b of getBuildings()) {
      if (Math.hypot(b.x - cx, b.z - cz) > MM_RANGE + 6) continue;
      ctx.fillRect(mapX(b.x - b.w / 2), mapY(b.z - b.d / 2), b.w * k, b.d * k);
    }

    // stations, clamped to the rim when out of range
    ctx.font = `${Math.round(S * 0.062)}px Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const st of STATIONS) {
      let sx = mapX(st.pos[0]);
      let sy = mapY(st.pos[2]);
      const dx = sx - S / 2;
      const dy = sy - S / 2;
      const dist = Math.hypot(dx, dy);
      const max = S / 2 - S * 0.09;
      let clamped = false;
      if (dist > max) {
        sx = S / 2 + (dx / dist) * max;
        sy = S / 2 + (dy / dist) * max;
        clamped = true;
      }
      const col = "#" + st.color.toString(16).padStart(6, "0");
      ctx.beginPath();
      ctx.arc(sx, sy, clamped ? S * 0.026 : S * 0.036, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.globalAlpha = clamped ? 0.6 : 1;
      ctx.fill();
      ctx.globalAlpha = 1;

      if (!clamped) {
        ctx.fillStyle = "#e2e8f0";
        ctx.fillText(st.label, sx, sy - S * 0.09);
      }
    }

    // Lamplighter's Lane — ring 3, wedge 4. From the plaza it is always past
    // the rim of a 42-unit map, so it is drawn clamped to the edge with its
    // name: the district is somewhere you walk out to, and this is the sign.
    const lane = getLane ? getLane() : null;
    if (lane) {
      let sx = mapX(lane.gate.x);
      let sy = mapY(lane.gate.z);
      const dx = sx - S / 2;
      const dy = sy - S / 2;
      const dist = Math.hypot(dx, dy);
      const max = S / 2 - S * 0.09;
      const clamped = dist > max && dist > 1e-3;
      if (clamped) {
        sx = S / 2 + (dx / dist) * max;
        sy = S / 2 + (dy / dist) * max;
      }
      ctx.beginPath();
      ctx.arc(sx, sy, clamped ? S * 0.03 : S * 0.04, 0, Math.PI * 2);
      ctx.fillStyle = "#ffb65c";
      ctx.globalAlpha = clamped ? 0.75 : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffb65c";
      ctx.fillText("LANE", sx, sy - S * 0.1);
    }

    // the car, while on foot
    if (!state.driving) {
      const ct = getCarBody().translation();
      const cxm = mapX(ct.x);
      const cym = mapY(ct.z);
      if (Math.hypot(cxm - S / 2, cym - S / 2) < S / 2 - 2) {
        ctx.fillStyle = "#22d3ee";
        ctx.fillRect(cxm - S * 0.028, cym - S * 0.045, S * 0.056, S * 0.09);
      }
    }

    // the six stones
    for (const st of getStones()) {
      if (st.taken) continue;
      const sx = mapX(st.pos.x);
      const sy = mapY(st.pos.z);
      if (Math.hypot(sx - S / 2, sy - S / 2) < S / 2 - 2) {
        ctx.beginPath();
        ctx.arc(sx, sy, S * 0.022, 0, Math.PI * 2);
        ctx.fillStyle = "#ffd166";
        ctx.fill();
      }
    }

    // the sentinel
    if (isSentinelActive()) {
      const sx = mapX(getSentinel().position.x);
      const sy = mapY(getSentinel().position.z);
      ctx.beginPath();
      ctx.arc(sx, sy, S * 0.03, 0, Math.PI * 2);
      ctx.fillStyle = "#ef4444";
      ctx.fill();
    }

    // the heading arrow, always at the centre
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(Math.atan2(fz, fx) + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -S * 0.055);
    ctx.lineTo(S * 0.038, S * 0.045);
    ctx.lineTo(0, S * 0.022);
    ctx.lineTo(-S * 0.038, S * 0.045);
    ctx.closePath();
    ctx.fillStyle = state.driving ? "#22d3ee" : "#ffffff";
    ctx.fill();
    ctx.restore();
  }

  return { mm, mmCtx, MM_RANGE, markerEl, markerArrow, markerDist, sizeMinimap, updateMarker, drawMinimap };
}
