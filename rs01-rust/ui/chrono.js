// Chronomètre un tour. La voiture doit suivre la route : couper ne fait pas avancer.
import { LARGEUR, LIGNE } from './circuits.js';
import { decimales } from './textes.js';

const BORD = LARGEUR / 2 + 17;                 // au-delà, on ne compte plus l'avancée
export const PAS_TRACE = .1, TRACE_MAX = 3000; // une position toutes les 0,1 s, 5 minutes au plus

export function creerChrono(courbe) {
  const long = courbe.getLength(), n = Math.max(60, Math.round(long / 4)), pas = long / n;
  const p = courbe.getSpacedPoints(n).slice(0, n), t = p.map((_, i) => p[(i + 1) % n].clone().sub(p[(i - 1 + n) % n]).normalize());
  const fenetre = Math.min(Math.floor(n / 4), Math.ceil(60 / pas));
  let i = 0, s = 0, etat;
  const remettre = () => {
    i = 0; s = 0;
    etat = { long, enTour: false, temps: 0, fait: 0, horsPiste: false, dernier: etat?.dernier ?? null, trace: [] };
  };
  remettre();
  return {
    remettre, get etat() { return etat; },
    /** Renvoie 'depart', { ms, trace } à la fin d'un tour, ou rien. */
    avancer(x, z, cap, dt) {
      let mieux = Infinity, j = i;
      for (let k = -fenetre; k <= fenetre; k++) {
        const q = (i + k + n) % n, d = Math.hypot(p[q].x - x, p[q].z - z);
        if (d < mieux) { mieux = d; j = q; }
      }
      etat.horsPiste = mieux > BORD;
      const avant = s;
      if (!etat.horsPiste) {
        const ici = j * pas + (x - p[j].x) * t[j].x + (z - p[j].z) * t[j].z;
        let d = (ici - s) % long; if (d > long / 2) d -= long; if (d < -long / 2) d += long;
        s += d; i = j;
      }
      if (!etat.enTour) {
        if (avant < LIGNE && s >= LIGNE) {
          const reste = dt * (s - LIGNE) / (s - avant);
          Object.assign(etat, { enTour: true, temps: reste, fait: s - LIGNE, trace: [] });
          return 'depart';
        }
        if (s < LIGNE - long) s += long;        // un tour complet à l'envers ne donne pas d'avance
        return null;
      }
      etat.temps += dt; etat.fait = s - LIGNE;
      if (etat.fait < 0) { etat.enTour = false; etat.temps = etat.fait = 0; return null; }   // reparti derrière la ligne
      while (etat.trace.length <= etat.temps / PAS_TRACE && etat.trace.length < TRACE_MAX) etat.trace.push([+x.toFixed(1), +z.toFixed(1), +cap.toFixed(3), +etat.fait.toFixed(1)]);
      if (etat.fait < long) return null;
      const reste = dt * (etat.fait - long) / (s - avant || 1), ms = Math.round((etat.temps - reste) * 1000), { trace } = etat;
      s -= long;
      Object.assign(etat, { temps: reste, fait: s - LIGNE, dernier: ms, trace: [] });
      return { ms, trace };
    },
  };
}
export function formater(ms) {
  const c = Math.round(ms / 10), m = Math.floor(c / 6000);
  return `${m ? `${m}:` : ''}${decimales(`${String(Math.floor(c / 100) % 60).padStart(m ? 2 : 1, '0')}.${String(c % 100).padStart(2, '0')}`)}`;
}
/** Position du fantôme à l'instant `t` (s), ou null quand il a fini. */
export function lireTrace(trace, t) {
  const k = t / PAS_TRACE, i = Math.floor(k), a = trace[i], b = trace[i + 1];
  if (!a || !b) return null;
  return a.map((v, j) => v + (b[j] - v) * (k - i));
}
/** Écart en secondes avec le fantôme au même endroit de la piste : négatif, on est devant. */
export function ecart(trace, fait, temps) {
  let a = 0, b = trace.length - 1;
  if (b < 1 || fait > trace[b][3]) return null;
  while (a < b) { const m = (a + b) >> 1; if (trace[m][3] < fait) a = m + 1; else b = m; }
  const s1 = trace[a][3], s0 = a ? trace[a - 1][3] : 0;
  return temps - (a - (s1 > s0 ? (s1 - fait) / (s1 - s0) : 0)) * PAS_TRACE;
}
export function nettoyerRecords(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return {};
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v && v.ms > 0 && Number.isFinite(v.ms) && typeof v.empreinte === 'string' && Array.isArray(v.trace) && v.trace.length <= TRACE_MAX
    && v.trace.every(q => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite))).slice(0, 100));
}
