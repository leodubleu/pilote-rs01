// Le mouvement de la voiture à l'écran, et l'ordre envoyé à la vraie.
import { borner, CRANS, etat, position, PREMIER, vers } from './base.js';
import { reg } from './donnees.js';
import { angleMax, kmh } from './mesures.js';
import { suivreProgramme } from './atelier.js';
import { repousser } from './cartes.js';
import { appuis } from './commandes.js';
import { envoyer } from './liaison.js';
import { sons } from './sons.js';

export function conduire(dt) {
  if (etat.prog) return suivreProgramme(dt);
  const max = reg.max[reg.mode] / CRANS;
  const arret = etat.frein || etat.pad.frein;
  const y = arret ? 0 : (appuis.haut.size > 0) - (appuis.bas.size > 0) || etat.pad.y;
  const x = (appuis.droite.size > 0) - (appuis.gauche.size > 0) || etat.pad.x;
  // La gâchette dose entre le premier cran qui roule et la vitesse max du mode.
  const mini = PREMIER / CRANS, dose = Math.sign(y) * (mini + (max - mini) * Math.abs(y));
  // Montée des gaz progressive, coupure immédiate.
  etat.gaz = etat.test ? (etat.test.roule ? etat.test.cran / CRANS : 0)
    : y === 0 || y * etat.gaz < 0 ? 0 : borner(vers(Math.abs(etat.gaz) < mini ? Math.sign(y) * mini : etat.gaz, dose, dt * 1.6), -max, max);
  etat.direction = vers(etat.direction, etat.test ? etat.test.volant : x, dt * 7);

  const cible = Math.sign(etat.gaz) * kmh(Math.abs(etat.gaz) * CRANS) * 27.78;     // cm/s
  const avant = etat.vitesse;
  etat.freine = (etat.gaz === 0 && Math.abs(etat.vitesse) > 4) || arret;
  etat.vitesse += (cible - etat.vitesse) * (1 - Math.exp(-dt * (arret ? 11 : etat.gaz ? 5 : 3.5)));
  if (!etat.gaz && Math.abs(etat.vitesse) < .3) etat.vitesse = 0;
  const tourne = etat.vitesse / (reg.braquage.empattement || 12.3) * Math.tan(-etat.direction * angleMax(etat.direction));
  etat.cap += tourne * dt;
  position.x += Math.sin(etat.cap) * etat.vitesse * dt;
  position.z += Math.cos(etat.cap) * etat.vitesse * dt;

  // Reliée, la voiture en plastique fait foi : l'écran ne la contredit pas.
  if (etat.statut !== 'connecte') heurter();

  const accel = (etat.vitesse - avant) / dt;
  const k = 1 - Math.exp(-dt * 9);
  etat.roulis += (borner(tourne * etat.vitesse * .00028, -.09, .09) - etat.roulis) * k;
  etat.tangage += (borner(-accel * .00016, -.045, .045) - etat.tangage) * k;
}
/* Deux disques, avant et arrière. Un choc repousse la voiture et mange la vitesse qui va vers l'obstacle. */
export function heurter() {
  let choc = false;
  for (const cote of [6, -6]) {
    const p = repousser(etat.carte.obstacles, position.x + Math.sin(etat.cap) * cote, position.z + Math.cos(etat.cap) * cote, 4.3);
    if (!p) continue;
    if (!choc && Math.abs(etat.vitesse) > 12) sons.choc(borner(Math.abs(etat.vitesse) / 120, 0, 1));
    choc = true; position.x += p[0]; position.z += p[1];
    const n = Math.hypot(...p) || 1, face = -(p[0] * Math.sin(etat.cap) + p[1] * Math.cos(etat.cap)) / n * Math.sign(etat.vitesse);
    if (face > 0) etat.vitesse *= Math.max(0, 1 - face * 1.05);
  }
  return choc;
}
export function commande() {
  if (etat.prog) return ordre(etat.prog.reel && etat.prog.pousse ? etat.prog.e.cran : 0, etat.prog.reel ? etat.prog.e.volant : 0);
  const g = etat.test ? (etat.test.roule ? etat.test.cran / CRANS : 0) : etat.gaz;     // l'essai n'attend pas l'image suivante
  return ordre(Math.round(g * CRANS), etat.test ? etat.test.volant : etat.direction);
}
function ordre(v, volant) {
  const d = borner(Math.round(volant * CRANS) + reg.trim, -CRANS, CRANS);
  return { type: 'cmd', v: reg.invGaz ? -v : v, d: reg.invDir ? -d : d };
}
setInterval(() => { if (etat.statut === 'connecte') envoyer(etat.dernierOrdre = commande()); }, 50);
