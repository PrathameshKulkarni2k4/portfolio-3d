// ---------------------------------------------------------------------------
// The station guardians — the animated characters standing on each pad. The
// models are loaded by world/props.js; this module owns their clip switching
// and the per-frame turn-towards-the-player animation.
// ---------------------------------------------------------------------------

export function createGuides(scene, deps) {
  const { createGuardians, loader, assetBase, glowTexture, getPlayer } = deps;

  const guides = createGuardians({ scene, loader, assetBase, glowTexture });

  function setGuideClip(g, name) {
    if (!g.clips || !g.clips[name] || g.state === name) return;
    const from = g.clips[g.state];
    const to = g.clips[name];
    to.reset().play();
    if (from) to.crossFadeFrom(from, 0.25, false);
    g.state = name;
  }

  function updateGuides(dt, t) {
    const pt = getPlayer().translation();
    for (const g of guides) {
      const m = g.mesh;
      // skip the animation work for guardians far behind you
      if (Math.hypot(pt.x - m.position.x, pt.z - m.position.z) > 70) continue;
      if (g.awake) {
        m.rotation.y = Math.atan2(pt.x - m.position.x, pt.z - m.position.z);
      } else {
        m.rotation.y += dt * 0.25;
      }
      if (g.rune) g.rune.rotation.z += dt * (g.awake ? 1.6 : 0.5);
      if (g.aura) {
        g.aura.material.opacity = g.awake
          ? 0.16 + Math.sin(t * 5) * 0.04
          : 0.07 + Math.sin(t * 1.4 + m.position.x) * 0.02;
      }
      if (g.mixer) g.mixer.update(dt);
    }
  }

  return { guides, setGuideClip, updateGuides };
}
