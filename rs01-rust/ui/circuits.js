// Les circuits : leur tracé, leur dessin vu de dessus et la vérification de ce qu'on lit sur le disque.
// Un circuit : { id, nom, points: [[x, z]…], objets: [{ t, x, z, a }] }, en centimètres.
import * as THREE from 'three';
import { t } from './textes.js';

export const PISTE = [[-190, -60], [-150, -115], [-40, -120], [30, -80], [110, -118], [200, -85], [205, 10], [140, 50], [170, 105], [90, 125], [10, 70], [-70, 60], [-110, 120], [-195, 95]];
export const LARGEUR = 50, LIGNE = 21;         // largeur de la route ; ligne de départ, juste devant le nez
export const LIMITE = [310, 205];              // demi-taille du terrain à dessiner
export const OBJETS = { cone: { nom: 'Cône', r: 2 }, muret: { nom: 'Muret', l: 32.4, p: 3.2 }, pneus: { nom: 'Pneus', r: 4.7 } };
const OVALE = [[-120, -80], [0, -95], [120, -80], [165, 0], [120, 80], [0, 95], [-120, 80], [-165, 0]];

export function tracerCourbe(points) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  c.arcLengthDivisions = 800;
  return c;
}
const idNeuf = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const circuitNeuf = nom => ({ id: idNeuf(), nom, points: structuredClone(OVALE), objets: [] });
export const copier = (c, nom) => ({ ...structuredClone(c), id: idNeuf(), nom });
/** Change dès que la piste ou un obstacle bouge : un record ne vaut que pour un tracé donné. */
export function empreinte(c) {
  if (!c) return 'origine';
  let h = 5381;
  for (const k of JSON.stringify([c.points, c.objets])) h = (h * 33 ^ k.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

const nombre = (v, m) => (Number.isFinite(v) ? Math.min(m, Math.max(-m, v)) : 0);
export function nettoyerCircuits(liste) {
  if (!Array.isArray(liste)) return [];
  const vus = new Set();
  return liste.slice(0, 60).map(c => {
    const points = (Array.isArray(c?.points) ? c.points : []).filter(Array.isArray).slice(0, 80)
      .map(([x, z]) => [nombre(x, LIMITE[0]), nombre(z, LIMITE[1])])
      .filter((p, i, t) => !i || Math.hypot(p[0] - t[i - 1][0], p[1] - t[i - 1][1]) > 2);
    if (points.length < 3) return null;
    const objets = (Array.isArray(c.objets) ? c.objets : []).filter(o => o && Object.hasOwn(OBJETS, o.t)).slice(0, 150)
      .map(o => ({ t: o.t, x: nombre(o.x, LIMITE[0]), z: nombre(o.z, LIMITE[1]), a: nombre(o.a, 1000) }));
    let id = /^[a-z0-9]{1,30}$/.test(c.id) ? c.id : idNeuf();
    if (vus.has(id)) id = idNeuf();
    vus.add(id);
    return { id, nom: String(c.nom ?? '').slice(0, 40) || t('Sans nom'), points, objets };
  }).filter(Boolean);
}

/** Dessine la route sur un canvas 2D déjà mis à l'échelle (1 unité = 1 cm, origine au centre). */
export function peindreRoute(g, courbe) {
  const pts = courbe.getSpacedPoints(400);
  const trait = (w, c, tirets = []) => {
    g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z)); g.closePath();
    g.lineWidth = w; g.strokeStyle = c; g.setLineDash(tirets); g.lineJoin = 'round'; g.stroke();
  };
  trait(58, '#f3f0e6'); trait(58, '#c8372d', [9, 9]); trait(52, '#f3f0e6'); trait(LARGEUR, '#4a4d52');
  trait(.9, '#e9e6da', [9, 11]);
  g.setLineDash([]);
  const p = courbe.getPointAt(0), t = courbe.getTangentAt(0);
  g.save(); g.translate(p.x, p.z); g.rotate(Math.atan2(t.z, t.x));
  for (let i = 0; i < 2; i++) for (let j = 0; j < 10; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#1a1b1d'; g.fillRect(LIGNE - 5 + i * 5, -25 + j * 5, 5, 5); }
  g.restore();
}
export function peindreHerbe(g, x, z, l, h) {
  g.fillStyle = '#7f9c6c'; g.fillRect(x, z, l, h);
  g.fillStyle = '#87a474';
  for (let k = 0; k < l; k += 40) g.fillRect(x + k, z, Math.min(20, l - k), h);
}
export function peindreObjet(g, { t, x, z, a }) {
  const rond = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
  g.save(); g.translate(x, z); g.rotate(-a);
  if (t === 'cone') { g.fillStyle = '#d9481a'; g.fillRect(-2.6, -2.6, 5.2, 5.2); rond(1.9, '#f5f3ec'); rond(1, '#f0561d'); }
  else if (t === 'pneus') { rond(4.7, '#1c1d20'); rond(3.4, '#3a3d42'); rond(1.9, '#15171a'); }
  else for (let k = -2; k <= 2; k++) { g.fillStyle = k % 2 ? '#f5f3ec' : '#c8372d'; g.fillRect(k * 6.5 - 3.2, -1.8, 6.4, 3.6); }
  g.restore();
}
/** Petite image du circuit pour le menu. */
export function vignette(c, l = 224, h = 140) {
  const t = document.createElement('canvas'); t.width = l; t.height = h;
  const g = t.getContext('2d'), courbe = tracerCourbe(c.points), p = courbe.getSpacedPoints(120);
  const xs = p.map(q => q.x), zs = p.map(q => q.z), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const e = Math.min(l / (x1 - x0 + 90), h / (z1 - z0 + 90));
  g.scale(e, e); g.translate(l / e / 2 - (x0 + x1) / 2, h / e / 2 - (z0 + z1) / 2);
  peindreHerbe(g, x0 - 400, z0 - 400, x1 - x0 + 800, z1 - z0 + 800); peindreRoute(g, courbe); c.objets.forEach(o => peindreObjet(g, o));
  return t.toDataURL('image/jpeg', .85);
}

/** Portions où la route tourne plus court que `rayon` : [[début, fin]…] en part du tour. */
export function viragesSerres(courbe, rayon) {
  const n = Math.max(40, Math.round(courbe.getLength() / 5)), p = courbe.getSpacedPoints(n).slice(0, n), sorties = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i - 2 + n) % n], b = p[i], c = p[(i + 2) % n];
    const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), aire = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / 2;
    if (aire < 1e-6 || ab * bc * ca / (4 * aire) >= rayon) continue;
    const d = sorties[sorties.length - 1];
    if (d && d[1] >= (i - 1) / n) d[1] = (i + 1) / n; else sorties.push([(i - 1) / n, (i + 1) / n]);
  }
  return sorties;
}

/** Un tracé à main levée devient une boucle douce de quelques points. */
export function lisser(trait) {
  let long = 0;
  const cumul = trait.map((p, i) => (long += i ? Math.hypot(p[0] - trait[i - 1][0], p[1] - trait[i - 1][1]) : 0));
  const fermeture = Math.hypot(trait[0][0] - trait.at(-1)[0], trait[0][1] - trait.at(-1)[1]);
  if (trait.length < 5 || long < 220) return null;
  const boucle = [...trait, trait[0]], total = long + fermeture, dist = [...cumul, total];
  const n = Math.min(40, Math.max(6, Math.round(total / 45))), fin = n * 6, serie = [];
  for (let i = 0, k = 0; i < fin; i++) {
    const d = total * i / fin;
    while (dist[k + 1] < d) k++;
    const u = (d - dist[k]) / (dist[k + 1] - dist[k] || 1);
    serie.push([0, 1].map(j => boucle[k][j] + (boucle[k + 1][j] - boucle[k][j]) * u));
  }
  // Moyenne glissante : la main tremble, la route non.
  return Array.from({ length: n }, (_, i) => [0, 1].map(j => {
    let s = 0; for (let q = -5; q <= 5; q++) s += serie[(i * 6 + q + fin) % fin][j];
    return Math.round(s / 11);
  }));
}
