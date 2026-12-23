// Du réglage au mouvement : vitesses, angles et durées, d'après ce qui a été mesuré sur la vraie voiture.
import { CRANS, PREMIER } from './base.js';
import { reg } from './donnees.js';

const VMAX = 3.8;                 // km/h, vitesse de pointe annoncée, tant qu'on n'a pas mesuré
/* Vitesse d'un cran : mesurée si on l'a, sinon déduite des voisins ou de la notice.
   Mesurer 1 s puis 2 s et soustraire élimine le démarrage et l'arrêt. */
export function mesure(n) {
  const m = reg.mesures[n];
  return m && m[0] !== '' && m[1] !== '' && m[1] >= m[0] ? (m[1] - m[0]) * .036 : null;
}
export function kmh(cran) {
  if (cran < PREMIER) return 0;
  const pts = [[PREMIER - 1, 0]];
  for (let n = PREMIER; n <= CRANS; n++) { const v = mesure(n); if (v !== null) pts.push([n, v]); }
  if (pts.length === 1) return VMAX * (cran - PREMIER + 1) / (CRANS - PREMIER + 1);
  const i = pts.findIndex(p => p[0] >= cran);
  if (i < 0) { const [n, v] = pts[pts.length - 1]; return v + (VMAX - v) * (cran - n) / (CRANS - n || 1); }
  const [a, va] = pts[i - 1], [b, vb] = pts[i];
  return va + (vb - va) * (cran - a) / (b - a);
}

const ANGLE_SUPPOSE = 23;         // degrés, tant qu'on n'a pas mesuré
export function angleMax(cote) {
  const { empattement: e, g, d } = reg.braquage, ecart = (cote < 0 ? g || d : d || g);
  return e > 0 && ecart > 0 ? Math.atan(2 * e / ecart) : ANGLE_SUPPOSE * Math.PI / 180;
}

const mesuree = n => (mesure(n) > 0 && reg.mesures[n][0] > 0 ? reg.mesures[n] : null);
export const rayon = cote => (reg.braquage.empattement || 12.3) / Math.tan(angleMax(cote));
export const modele = {
  cran: m => reg.max[m],
  // Les distances relevées à 1 s et 2 s comprennent le démarrage et l'arrêt.
  distance(n, s) { const m = mesuree(n); return m ? (s <= 1 ? m[0] * s : m[0] + (s - 1) * (m[1] - m[0])) : kmh(n) * 27.78 * s; },
  duree(n, cm) { const m = mesuree(n); return Math.max(.15, m ? (cm <= m[0] ? cm / m[0] : 1 + (cm - m[0]) / (m[1] - m[0])) : cm / (kmh(n) * 27.78)); },
  // Les virages se font au cran le plus lent, celui du demi-tour chronométré.
  virage(cote, degres) {
    const cm = degres * Math.PI / 180 * rayon(cote), { tg, td } = reg.braquage, t = cote < 0 ? tg || td : td || tg;
    return { cran: PREMIER, cm, s: t > 0 ? t * degres / 180 : this.duree(PREMIER, cm) };
  },
};
