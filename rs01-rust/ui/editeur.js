// L'éditeur de circuits : un plan vu de dessus, sur toute la fenêtre.
import { LIMITE, OBJETS, lisser, peindreHerbe, peindreObjet, peindreRoute, tracerCourbe, viragesSerres } from './circuits.js';

const copie = v => structuredClone(v);
export function creerPlan({ toile, change, choisi, rayon, panneau }) {
  const g = toile.getContext('2d');
  let circuit = null, outil = 'modifier', sel = null, geste = null, passe = [], courbe = null, serres = [], survol = null, echelle = 1, ox = 0, oy = 0;

  const vers = e => [(e.clientX - ox) / echelle, (e.clientY - oy) / echelle];
  const tenir = ([x, z]) => [Math.round(Math.min(LIMITE[0], Math.max(-LIMITE[0], x))), Math.round(Math.min(LIMITE[1], Math.max(-LIMITE[1], z)))];
  const photo = () => copie({ points: circuit.points, objets: circuit.objets });
  const retenir = p => { passe.push(p); if (passe.length > 80) passe.shift(); };
  function maj(fini = true) {
    courbe = tracerCourbe(circuit.points); serres = viragesSerres(courbe, rayon() * .85);
    peindre(); choisi(sel && (sel.point !== undefined ? { point: sel.point } : { objet: circuit.objets[sel.objet] }));
    if (fini) change({ long: courbe.getLength(), serres: serres.length, annulable: passe.length > 0 });
  }
  function selectionner(s) { sel = s; }

  function dimensionner() {
    const l = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio), gauche = panneau() + 20, haut = 112;
    toile.width = l * d; toile.height = h * d;
    echelle = Math.max(.3, Math.min((l - gauche - 24) / (LIMITE[0] * 2 + 20), (h - haut - 24) / (LIMITE[1] * 2 + 20)));
    ox = gauche + (l - gauche - 24) / 2; oy = haut + (h - haut - 24) / 2;
    if (circuit) peindre();
  }
  function peindre() {
    const d = toile.width / innerWidth, [lx, lz] = LIMITE;
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#cbb48f'; g.fillRect(0, 0, innerWidth, innerHeight);
    g.setTransform(d * echelle, 0, 0, d * echelle, d * ox, d * oy);
    peindreHerbe(g, -lx - 10, -lz - 10, lx * 2 + 20, lz * 2 + 20);
    g.strokeStyle = '#ffffff38'; g.lineWidth = 1 / echelle;                       // un carreau : 50 cm
    for (let x = -300; x <= 300; x += 50) { g.beginPath(); g.moveTo(x, -lz - 10); g.lineTo(x, lz + 10); g.stroke(); }
    for (let z = -200; z <= 200; z += 50) { g.beginPath(); g.moveTo(-lx - 10, z); g.lineTo(lx + 10, z); g.stroke(); }
    if (geste?.trait) {
      g.lineCap = g.lineJoin = 'round'; g.lineWidth = 50; g.strokeStyle = '#4a4d52a0'; g.beginPath();
      geste.trait.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x, z)); g.stroke(); g.lineCap = 'butt';
      return;
    }
    peindreRoute(g, courbe);
    g.lineWidth = 6; g.strokeStyle = '#ff2fa0';
    for (const [a, b] of serres) {
      g.beginPath();
      for (let u = a; u <= b + 1e-9; u += .004) { const p = courbe.getPointAt(((u % 1) + 1) % 1); g[u === a ? 'moveTo' : 'lineTo'](p.x, p.z); }
      g.stroke();
    }
    // Le sens de la course
    for (let k = 1; k < 8; k++) {
      const p = courbe.getPointAt(k / 8), t = courbe.getTangentAt(k / 8);
      g.save(); g.translate(p.x, p.z); g.rotate(Math.atan2(t.z, t.x)); g.strokeStyle = '#ffffffb0'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-5, -8); g.lineTo(5, 0); g.lineTo(-5, 8); g.stroke(); g.restore();
    }
    circuit.objets.forEach((o, i) => {
      peindreObjet(g, o);
      if (sel?.objet === i) { g.strokeStyle = '#15171a'; g.lineWidth = 2 / echelle; g.beginPath(); g.arc(o.x, o.z, o.t === 'muret' ? 19 : 9, 0, 7); g.stroke(); }
    });
    circuit.points.forEach(([x, z], i) => {
      const r = (sel?.point === i ? 9 : 7) / echelle;
      g.beginPath(); g.arc(x, z, r, 0, 7); g.fillStyle = sel?.point === i ? '#ffc800' : i ? '#f6f4ee' : '#1d7a46'; g.fill();
      g.lineWidth = 2 / echelle; g.strokeStyle = '#15171a'; g.stroke();
    });
    if (survol && OBJETS[outil]) { g.globalAlpha = .55; peindreObjet(g, poser(survol)); g.globalAlpha = 1; }
  }

  /** Un muret se range tout seul le long de la route la plus proche. */
  function poser([x, z]) {
    let a = 0;
    if (outil === 'muret') { const u = proche([x, z]).u, t = courbe.getTangentAt(u); a = -Math.atan2(t.z, t.x); }
    return { t: outil, x, z, a: +a.toFixed(3) };
  }
  function proche([x, z]) {
    let d = Infinity, u = 0;
    for (let i = 0; i < 400; i++) { const p = courbe.getPointAt(i / 400), k = Math.hypot(p.x - x, p.z - z); if (k < d) { d = k; u = i / 400; } }
    return { d, u };
  }
  function sous([x, z]) {
    const marge = 6 / echelle;
    for (let i = circuit.objets.length - 1; i >= 0; i--) {
      const o = circuit.objets[i], dx = x - o.x, dz = z - o.z, c = Math.cos(o.a), s = Math.sin(o.a);
      if (o.t === 'muret' ? Math.abs(dx * c - dz * s) < 17 + marge && Math.abs(dx * s + dz * c) < 3 + marge : Math.hypot(dx, dz) < OBJETS[o.t].r + marge) return { objet: i };
    }
    const i = circuit.points.findIndex(p => Math.hypot(p[0] - x, p[1] - z) < 13 / echelle);
    return i >= 0 ? { point: i } : null;
  }
  /** Rang où insérer un point : juste après celui qui précède `u` sur la route. */
  const rang = u => Math.floor(courbe.getUtoTmapping(u) * circuit.points.length) + 1;

  toile.onpointerdown = e => {
    if (e.button || !circuit) return;
    toile.setPointerCapture(e.pointerId);
    const p = vers(e), q = tenir(p);
    if (outil === 'dessiner') { geste = { trait: [q] }; return peindre(); }
    const avant = photo(), touche = sous(p);
    if (touche) { selectionner(touche); geste = { avant, bouge: false, p0: p }; }
    else if (OBJETS[outil]) {
      if (circuit.objets.length >= 150) return;
      circuit.objets.push(poser(q)); selectionner({ objet: circuit.objets.length - 1 }); retenir(avant); geste = { bouge: true };
    } else {
      const { d, u } = proche(p);
      if (d < 27 && circuit.points.length < 80) {
        const i = rang(u); circuit.points.splice(i, 0, q); selectionner({ point: i }); retenir(avant); geste = { bouge: true };
      } else selectionner(null);
    }
    maj();
  };
  toile.onpointermove = e => {
    const p = vers(e), q = tenir(p);
    if (!geste) { survol = OBJETS[outil] && !sous(p) ? q : null; if (OBJETS[outil]) peindre(); toile.style.cursor = outil === 'modifier' ? (circuit && sous(p) ? 'grab' : 'default') : 'crosshair'; return; }
    if (geste.trait) { const [x, z] = geste.trait.at(-1); if (Math.hypot(q[0] - x, q[1] - z) > 4) { geste.trait.push(q); peindre(); } return; }
    if (!sel) return;
    if (!geste.bouge) { if (Math.hypot(p[0] - geste.p0[0], p[1] - geste.p0[1]) * echelle < 3) return; geste.bouge = true; retenir(geste.avant); }
    if (sel.point !== undefined) {
      if (circuit.points.some((o, i) => i !== sel.point && Math.hypot(o[0] - q[0], o[1] - q[1]) < 8)) return;
      circuit.points[sel.point] = q;
    } else Object.assign(circuit.objets[sel.objet], { x: q[0], z: q[1] });
    maj();
  };
  toile.onpointerup = toile.onpointercancel = e => {
    const trait = geste?.trait; geste = null;
    if (!trait) return;
    const points = e.type === 'pointerup' && lisser(trait);
    if (points) { retenir(photo()); circuit.points = points; selectionner(null); }
    maj(); if (!points) change({ court: true, annulable: passe.length > 0 });
  };
  toile.onpointerleave = () => { if (!geste && survol) { survol = null; peindre(); } };
  addEventListener('resize', dimensionner);

  return {
    ouvrir(c) { circuit = c; passe = []; sel = geste = survol = null; courbe = tracerCourbe(c.points); dimensionner(); maj(); },
    outil(o) { outil = o; survol = null; toile.style.cursor = o === 'modifier' ? 'default' : 'crosshair'; if (circuit) peindre(); },
    annuler() { const p = passe.pop(); if (!p) return; Object.assign(circuit, p); sel = null; maj(); },
    oter() {
      if (!sel || geste) return;
      if (sel.point !== undefined) { if (circuit.points.length <= 3) return; retenir(photo()); circuit.points.splice(sel.point, 1); }
      else { retenir(photo()); circuit.objets.splice(sel.objet, 1); }
      sel = null; maj();
    },
    tourner(degres) { if (sel?.objet === undefined) return; retenir(photo()); circuit.objets[sel.objet].a = +(circuit.objets[sel.objet].a - degres * Math.PI / 180).toFixed(3); maj(); },
    departIci() { if (!sel?.point) return; retenir(photo()); circuit.points = [...circuit.points.slice(sel.point), ...circuit.points.slice(0, sel.point)]; sel = { point: 0 }; maj(); },
    inverser() { retenir(photo()); circuit.points = [circuit.points[0], ...circuit.points.slice(1).reverse()]; sel = null; maj(); },
    viderObjets() { if (!circuit.objets.length) return; retenir(photo()); circuit.objets = []; sel = null; maj(); },
  };
}
