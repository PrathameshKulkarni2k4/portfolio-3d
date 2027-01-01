// ---------------------------------------------------------------------------
// Portfolio content, game constants and the per-run seed.
// Nothing here touches the DOM or three.js, so it is safe to import anywhere.
// ---------------------------------------------------------------------------

export const EMAIL = "prathameshkulkarni22092004@gmail.com";
// import.meta.env only exists under Vite; the fallback lets plain Node import this
// file for the unit tests
export const ASSET_BASE = import.meta.env?.BASE_URL ?? "/";

export function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the whole layout is seeded from the date and hour, so every run differs.
// Both are live bindings: a run loaded from a replay link re-seeds them with
// setWorldSeed before the world is built, so the layout matches that run.
export let worldSeed =
  Number(new Date().toISOString().slice(0, 13).replace(/\D/g, "")) % 100000;
export let worldRng = mulberry32(worldSeed);

// a replay carries its own seed; anything that is not a non-negative integer
// falls back to 0 rather than poisoning the PRNG
export function setWorldSeed(seed) {
  worldSeed = Number.isInteger(seed) && seed >= 0 ? seed : 0;
  worldRng = mulberry32(worldSeed);
}

export const STATIONS = [
  {
    id: "about",
    label: "About",
    guide: "The Chronicler",
    color: 0x38bdf8,
    pos: [-11, 0, -7],
    html: `
      <div class="stat-grid">
        <div class="stat-card"><b>8.74</b><span>CGPA</span></div>
        <div class="stat-card"><b>2025</b><span>GATE qualified</span></div>
        <div class="stat-card"><b>200+</b><span>LeetCode solved</span></div>
        <div class="stat-card"><b>10</b><span>projects shipped</span></div>
      </div>
      <p class="lead">Software Engineer at Xperate, Pune. B.Tech CSE (2026).</p>
      <p>I build full-stack products with the MERN stack and wire in AI where it
      earns its place — currently building bespoke software for law firms and
      SME businesses.</p>
    `,
  },
  {
    id: "projects",
    label: "Projects",
    guide: "The Architect",
    color: 0xf59e0b,
    pos: [11, 0, -7],
    html: `
      <a class="project-card" href="https://roombuddyforstudent.vercel.app" target="_blank" rel="noreferrer">
        <span class="project-name">RoomBuddy <i>↗</i></span>
        <span class="project-desc">PG room booking — Socket.IO availability, JWT roles, Razorpay webhook</span>
      </a>
      <a class="project-card" href="https://tiffinsplit.vercel.app" target="_blank" rel="noreferrer">
        <span class="project-name">TiffinSplit <i>↗</i></span>
        <span class="project-desc">Shared meal-cost splitter on Next.js + Supabase</span>
      </a>
      <a class="project-card" href="https://prathameshkulkarni2k4.github.io/cinematch/" target="_blank" rel="noreferrer">
        <span class="project-name">CineMatch <i>↗</i></span>
        <span class="project-desc">Content-based movie recommender, 4,806 titles</span>
      </a>
      <a class="project-card" href="https://github.com/PrathameshKulkarni2k4/flakeguard" target="_blank" rel="noreferrer">
        <span class="project-name">flakeguard <i>↗</i></span>
        <span class="project-desc">CLI that finds and ranks flaky tests</span>
      </a>
      <p class="link-row"><a href="https://prathamesh-kulkarni-portfolio.vercel.app" target="_blank" rel="noreferrer">See all ten projects →</a></p>
    `,
  },
  {
    id: "skills",
    label: "Skills",
    guide: "The Smith",
    color: 0xf97316,
    pos: [-11, 0, 9],
    html: `
      <p class="group-label">Languages</p>
      <div class="chips"><span class="pill">TypeScript</span><span class="pill">JavaScript</span>
      <span class="pill">Java</span><span class="pill">Python</span><span class="pill">C++</span><span class="pill">SQL</span></div>
      <p class="group-label">Frontend</p>
      <div class="chips"><span class="pill">React</span><span class="pill">Next.js</span>
      <span class="pill">Angular</span><span class="pill">Tailwind CSS</span><span class="pill">Vite</span></div>
      <p class="group-label">Backend &amp; data</p>
      <div class="chips"><span class="pill">Node.js</span><span class="pill">Express</span><span class="pill">.NET</span>
      <span class="pill">MongoDB</span><span class="pill">PostgreSQL</span><span class="pill">Supabase</span>
      <span class="pill">Socket.IO</span></div>
      <p class="group-label">Mobile, AI &amp; tooling</p>
      <div class="chips"><span class="pill">Flutter</span><span class="pill">Rust</span>
      <span class="pill">LLM APIs</span><span class="pill">GitHub Actions</span></div>
    `,
  },
  {
    id: "contact",
    label: "Contact",
    guide: "The Herald",
    color: 0xef4444,
    pos: [11, 0, 9],
    html: `
      <p class="lead">Open to full-stack and AI engineering roles.</p>
      <div class="cta-row">
        <a class="cta" href="mailto:${EMAIL}">Email me</a>
        <a class="cta ghost" href="${ASSET_BASE}Prathamesh_Kulkarni_Resume.pdf" target="_blank" rel="noreferrer">Download resume ↗</a>
      </div>
      <p class="link-row">
        <a href="https://github.com/PrathameshKulkarni2k4" target="_blank" rel="noreferrer">GitHub</a>
        <a href="https://www.linkedin.com/in/prathameshkulkarni2k4/" target="_blank" rel="noreferrer">LinkedIn</a>
        <a href="https://leetcode.com/u/PrathameshKulkarni2k4/" target="_blank" rel="noreferrer">LeetCode</a>
      </p>
    `,
  },
];

export const POWERS = [
  "super jump",
  "dash",
  "repulsor blast",
  "portal hop",
  "car boost",
  "the gate",
];

export const WEATHERS = ["Clear", "Rain", "Storm", "Fog", "Snow"];


// The objective pill's copy for the first minute (milestone M6). A stranger
// lands in the plaza with no idea what to do; the note nearest the spawn is
// the cheapest first win, and the on-screen marker already points at it.
// Once the first note is picked up the pill goes back to the game's own goal.
export const FIRST_STEPS = {
  note: "Find the glowing note",
  stones: "Collect the six stones",
  lane: "Light the posts on Lamplighter's Lane",
};

/* ------------------------------------------------------------------ */
/* Volume 2, district 1 — Lamplighter's Lane                           */
/*                                                                     */
/* Placement. θ is the bearing from the +X axis in the XZ plane, taken  */
/* as atan2(z, x) and measured in degrees: x = cos θ · r, z = sin θ · r. */
/* Wedge 4 is the 45° sector from 180° to 225°, so the district sits in */
/* the -x/-z quarter, across the plaza from the camp (θ ≈ 52°). Ring 3  */
/* is the outer ring, r 48–72: 48 clears the r = 46 ring road and the   */
/* city towers that stop at r = 44, and 72 stays well inside the 120    */
/* half-extent of the ground slab in core/physics.js.                   */
/*                                                                     */
/* Height. terrainHeight() over this wedge runs −0.01–3.38, so the pad  */
/* is cut flat at y = 2.0: just above the ring road at the gate, with a */
/* 2-unit ramp up to the gate and a retaining verge at r = 70–72 where  */
/* the hill is higher than the pad.                                     */
/* ------------------------------------------------------------------ */

export const LANE = {
  ring: 3,
  wedge: 4,
  startDeg: 180,
  endDeg: 225,
  innerR: 48,
  outerR: 72,
  padY: 2.0,
  gateDeg: 202.5,
  landmarkR: 68,
  landmarkDeg: 210,
  wellR: 62,
  wellDeg: 206,
  wellOffset: 4.4,
  laneHalfWidth: 3.0,
  wallHeight: 5.8,
  wallThickness: 1.1,
  postCount: 9,
  postOffset: 2.1,
  // the spine W2…W8 of the chapter's walk, as [radius, degrees]
  spine: [
    [50, 202.5],
    [52, 202.5],
    [56, 202.5],
    [58, 204],
    [62, 206],
    [65, 208],
    [68, 210],
  ],
  // where the shadow volumes stand, as a fraction of the lane's length
  volumeStations: [0.32, 0.5, 0.66, 0.82],
  // the wick fonts: three oil basins along the lane, at a fraction of its
  // length and an offset to one side — the only place oil comes from. Each
  // fraction is midway between two posts, so a font and a post never crowd
  // each other; `fontSides` puts each one opposite the post it is nearest.
  fontStations: [0.122, 0.456, 0.789],
  fontSides: [1, -1, 1],
  fontOffset: 2.1,
  plantRange: 2.2,
  loreRange: 3.2,
};

// the bearing of a point from the +X axis, in degrees 0–360. The one place
// the district's angle convention is written down in code.
export function bearingDeg(x, z) {
  const d = (Math.atan2(z, x) * 180) / Math.PI;
  return d < 0 ? d + 360 : d;
}

// is a point inside the district's footprint — ring 3, wedge 4? `pad` widens
// the annulus and the sector by that much, for the tests and the hint text.
export function inLaneWedge(x, z, pad = 0) {
  const r = Math.hypot(x, z);
  const d = bearingDeg(x, z);
  // a hair of slack, so a point built at exactly r = 48 with cos/sin is not
  // thrown out by 47.99999999999999
  const eps = 1e-6;
  return (
    r >= LANE.innerR - pad - eps &&
    r <= LANE.outerR + pad + eps &&
    d >= LANE.startDeg - pad - eps &&
    d <= LANE.endDeg + pad + eps
  );
}

// the Wick Rule's tuning table — the chapter's numbers, in one named place
export const WICK = {
  oilCap: 100,
  startOil: 60,
  plantCost: 10,
  holdTime: 0.35,
  burnTime: 45,
  lampRadius: 7.0,
  shadowAdvance: 1.2,
  shadowRecede: 2.0,
  hitCost: 5,
  hitPush: 3.0,
  pushTime: 0.25,
  hitCooldown: 0.8,
  hitRadius: 1.2,
  respawnOil: 20,
  snuffTime: 1.0,
  volumeMaxFront: 16,
  // drawing oil at a wick font: a key press gives 20 and then locks out for
  // 3 s, and simply standing at one drips 0.5 oil a second into the reserve
  refillRange: 2.6,
  refillAmount: 20,
  refillCooldown: 3.0,
  dripRange: 2.2,
  dripRate: 0.5,
};
