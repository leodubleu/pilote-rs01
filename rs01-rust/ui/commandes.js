// Clavier, boutons à l'écran et manette.
import { $, etat } from './base.js';
import { enregistrer, reg } from './donnees.js';
import { arreterProgramme } from './atelier.js';
import { plan } from './dessin.js';
import { aller } from './ecrans.js';
import { afficherJeu } from './jeu.js';
import { recentrer } from './lieux.js';
import { creerManette } from './manette.js';
import { arreterTest, choisirMode, ouvrirReglages } from './reglages.js';
import { sons } from './sons.js';
import { t as traduit } from './textes.js';

/* ---------- Clavier et boutons ---------- */
// Par position physique : ZQSD sur un clavier AZERTY, WASD sur un QWERTY.
const CODES = { KeyW: 'haut', KeyA: 'gauche', KeyS: 'bas', KeyD: 'droite', ArrowUp: 'haut', ArrowLeft: 'gauche', ArrowDown: 'bas', ArrowRight: 'droite' };
export const appuis = { haut: new Set(), bas: new Set(), gauche: new Set(), droite: new Set() };
const enConduite = f => () => { if (etat.ecran === 'conduite') f(); };
// Boutons de la manette : A phares, Y caméra, X recommencer, LB et RB mode, Start menu.
const manette = creerManette({
  0: enConduite(() => { etat.phares = !etat.phares; }), 3: enConduite(() => { etat.plan3d = (etat.plan3d + 1) % 3; }), 2: enConduite(() => recentrer()),
  4: enConduite(() => choisirMode(Math.max(0, reg.mode - 1))), 5: enConduite(() => choisirMode(Math.min(3, reg.mode + 1))),
  9: () => aller(etat.ecran === 'conduite' ? 'menu' : 'conduite'),
});
const touches = Object.fromEntries([...document.querySelectorAll('#touches button')].map(b => [b.dataset.t, b]));
const montrer = () => { for (const t in appuis) touches[t].classList.toggle('actif', appuis[t].size > 0); };
export function toutLacher() {
  arreterTest();
  for (const s of Object.values(appuis)) s.clear();
  manette.retenir(); etat.pad = { nom: etat.pad.nom, x: 0, y: 0, frein: false };
  etat.frein = false; montrer();
}

addEventListener('keydown', e => {
  sons.reveiller();
  if (etat.prog && !e.metaKey && (CODES[e.code] || ['Space', 'Escape'].includes(e.code))) { arreterProgramme('Arrêté.'); e.preventDefault(); return; }
  if (e.code === 'Escape') {
    if (etat.test) arreterTest();
    else if ($('reglages').classList.contains('ouvert')) ouvrirReglages(false);
    else aller(etat.ecran === 'conduite' ? 'menu' : etat.ecran === 'menu' ? 'menu' : etat.precedent);
    return;
  }
  if (e.target.matches?.('input[type=number], input[type=text], select, .tete')) return;
  if (etat.ecran === 'editeur') {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { plan.annuler(); e.preventDefault(); return; }
    if (e.code === 'Delete' || e.code === 'Backspace') { plan.oter(); e.preventDefault(); return; }
    if (e.code === 'KeyR' && !e.metaKey) { plan.tourner(15); return; }
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return toutLacher();   // macOS perd les relâchements avec Cmd
  const reglette = e.target.type === 'range' && e.code.startsWith('Arrow');
  const t = CODES[e.code];
  if (t && !reglette && etat.ecran === 'conduite') { appuis[t].add(e.code); montrer(); e.preventDefault(); return; }
  if (e.code === 'Space' && !e.target.matches?.('button, input, summary')) { arreterTest(true); etat.frein = true; e.preventDefault(); return; }
  if (e.repeat || e.target.type === 'range') return;
  const chiffre = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (chiffre) choisirMode(chiffre[1] - 1);
  else if (e.code === 'KeyL') etat.phares = !etat.phares;
  else if (e.code === 'KeyC') etat.plan3d = (etat.plan3d + 1) % 3;
  else if (e.code === 'KeyR' && etat.ecran !== 'editeur') recentrer();
  else if (e.code === 'KeyG') aller('garage');
  else if (e.code === 'KeyP') aller('atelier');
  else if (e.code === 'KeyM') aller('menu');
  else if (e.code === 'KeyE') aller('editeur');
  else if (e.code === 'KeyF') { reg.jeu.fantome = !reg.jeu.fantome; afficherJeu(); enregistrer(); }
  else if (e.code === 'KeyN') { reg.jeu.sons = !reg.jeu.sons; afficherJeu(); enregistrer(); }
});
addEventListener('keyup', e => {
  const t = CODES[e.code];
  if (t) { appuis[t].delete(e.code); montrer(); }
  if (e.code === 'Space') etat.frein = false;
});
addEventListener('blur', toutLacher);
document.addEventListener('visibilitychange', () => document.hidden && toutLacher());
for (const [t, b] of Object.entries(touches)) {
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); appuis[t].add('doigt'); montrer(); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { appuis[t].delete('doigt'); montrer(); };
}

/** À appeler à chaque image, avant de faire avancer la voiture. */
export function lireManette() {
  const p = manette.lire();
  if (p.nom !== etat.pad.nom) $('manette').textContent = p.nom ? traduit('Reliée : {nom}', { nom: p.nom.replace(/\s*\(.*$/, '') }) : traduit('Aucune. Branche-la, puis appuie sur un de ses boutons.');
  if ((p.x || p.y || p.frein) && etat.prog) arreterProgramme('Arrêté.');
  etat.pad = etat.ecran === 'conduite' && !etat.test ? p : { nom: p.nom, x: 0, y: 0, frein: false };
}
