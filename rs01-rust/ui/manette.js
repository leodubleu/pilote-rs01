// Manette de jeu. Disposition standard : gâchettes pour les gaz et le frein, stick gauche pour tourner.
const ZONE_MORTE = .14;
const doux = v => (Math.abs(v) < ZONE_MORTE ? 0 : Math.sign(v) * (Math.abs(v) - ZONE_MORTE) / (1 - ZONE_MORTE));
export function creerManette(actions) {
  let avant = [], retenue = true;
  const libre = { nom: '', x: 0, y: 0, frein: false };
  return {
    /** Après un arrêt, il faut tout relâcher avant de repartir : un doigt oublié ne relance pas la voiture. */
    retenir() { retenue = true; },
    lire() {
      const m = document.hasFocus() ? [...(navigator.getGamepads?.() || [])].find(g => g?.connected && g.buttons.length >= 8) : null;
      if (!m) { avant = []; retenue = true; return libre; }
      const b = i => m.buttons[i]?.value || 0, bas = m.buttons.map(q => q.pressed);
      for (const [i, f] of Object.entries(actions)) if (bas[i] && avant.length && !avant[i]) f();
      avant = bas;
      const g = v => (v < .06 ? 0 : v), y = g(b(7)) - g(b(6)) || (bas[12] ? 1 : 0) - (bas[13] ? 1 : 0);
      const x = doux(m.axes[0] || 0) || (bas[15] ? 1 : 0) - (bas[14] ? 1 : 0), frein = !!bas[1];
      if (retenue) { if (x || y || frein) return { ...libre, nom: m.id }; retenue = false; }
      return { nom: m.id, x, y, frein };
    },
  };
}
