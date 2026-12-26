// Le mode programmation : vérifie le programme, le simule ou l'envoie à la voiture.
import * as THREE from 'three';
import { $, borner, CRANS, enKmh, etat, position, vers } from './base.js';
import { enregistrer, MODES, reg } from './donnees.js';
import { modele, rayon } from './mesures.js';
import { scene } from './scene.js';
import { repousser } from './cartes.js';
import { toutLacher } from './commandes.js';
import { commande, heurter } from './conduite.js';
import { envoyer } from './liaison.js';
import { creerEditeur, tracer, traduire } from './programme.js';
import { t } from './textes.js';

export const pointilles = new THREE.InstancedMesh(new THREE.CircleGeometry(.75, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 1500);
pointilles.position.y = .3; pointilles.count = 0; pointilles.frustumCulled = false; pointilles.visible = false;
scene.add(pointilles);

const JAUNE = new THREE.Color(0xffc800), ROSE = new THREE.Color(0xff2fa0);
const enCours = () => reg.prog.liste[reg.prog.actif];
const editeur = creerEditeur({ pile: $('pile'), palette: $('palette'), modes: MODES.map(m => t(m.nom)), change: () => { verifierProgramme(); enregistrer(); } });
export function verifierProgramme() {
  let faux = '';
  try { etat.traduit = traduire(enCours().blocs, modele); } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    etat.traduit = { etapes: [], ms: 0 }; faux = e.message;
  }
  const { etapes, ms } = etat.traduit;
  const points = tracer(etapes, etat.origineProg, rayon), saut = Math.max(1, Math.ceil(points.length / 1500));
  const choc = points.findIndex(([x, z]) => repousser(etat.carte.obstacles, x, z, 5));
  const cm = etapes.reduce((s, e) => s + Math.abs(e.ds), 0), virages = etapes.some(e => e.ds && e.volant);
  $('progInfo').textContent = faux || (ms ? [
    t('Environ {s} s et {m} m.', { s: Math.round(ms / 1000), m: enKmh(cm / 100) }),
    choc >= 0 && t('Le trajet touche un obstacle, en rose.'),
    virages && !reg.braquage.tg && !reg.braquage.td && t('Virages estimés : chronomètre un demi-tour dans Réglages > Mesurer le braquage.'),
  ].filter(Boolean).join(' ') : t('Programme vide.'));
  $('simuler').disabled = !ms; $('lancer').disabled = !ms || etat.statut !== 'connecte';
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, z] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  Object.assign(etat.cadre, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(45, Math.hypot(x1 - x0, z1 - z0) * .85 + 12) });
  // Plus la vue est large, plus les pointillés sont gros.
  const m = new THREE.Matrix4(), k = Math.max(1, etat.cadre.r / 130);
  let n = 0;
  for (let i = 0; i < points.length; i += saut) {
    pointilles.setColorAt(n, choc >= 0 && i >= choc ? ROSE : JAUNE);
    pointilles.setMatrixAt(n++, m.makeScale(k, 1, k).setPosition(points[i][0], 0, points[i][1]));
  }
  if (pointilles.instanceColor) pointilles.instanceColor.needsUpdate = true;
  pointilles.count = n; pointilles.instanceMatrix.needsUpdate = true;
}
function listerProgrammes() {
  $('progs').replaceChildren(...reg.prog.liste.map((p, i) => new Option(p.nom || t('Sans nom'), i)));
  $('progs').value = reg.prog.actif; $('progNom').value = enCours().nom;
  $('progOter').textContent = t('Supprimer');
}
export function choisirProgramme(i) { reg.prog.actif = i; listerProgrammes(); editeur.charger(enCours().blocs); verifierProgramme(); }
$('progs').onchange = e => { choisirProgramme(+e.target.value); enregistrer(); };
$('progNom').oninput = e => { enCours().nom = e.target.value; $('progs').options[reg.prog.actif].text = e.target.value || t('Sans nom'); enregistrer(); };
$('progNeuf').onclick = () => {
  reg.prog.liste.push({ nom: t('Programme {n}', { n: reg.prog.liste.length + 1 }), blocs: [] });
  choisirProgramme(reg.prog.liste.length - 1); enregistrer(); $('progNom').select();
};
$('progOter').onclick = e => {               // un second clic confirme
  const b = e.currentTarget;
  if (b.textContent === t('Supprimer')) { b.textContent = t('Vraiment ?'); setTimeout(() => { b.textContent = t('Supprimer'); }, 2500); return; }
  reg.prog.liste.splice(reg.prog.actif, 1);
  if (!reg.prog.liste.length) reg.prog.liste.push({ nom: t('Programme {n}', { n: 1 }), blocs: [] });
  choisirProgramme(Math.max(0, reg.prog.actif - 1)); enregistrer();
};

function deplacer(ds, volant) {
  const tourne = volant ? -volant * ds / rayon(volant) : 0;
  position.x += Math.sin(etat.cap + tourne / 2) * ds; position.z += Math.cos(etat.cap + tourne / 2) * ds;
  etat.cap += tourne;
}
function lancerProgramme(reel) {
  if (reel && etat.statut !== 'connecte') return;
  toutLacher(); verifierProgramme();
  if (!etat.traduit.etapes.length) return;
  position.set(etat.origineProg.x, 0, etat.origineProg.z); etat.cap = etat.origineProg.cap; etat.vitesse = etat.gaz = 0;
  etat.prog = { i: -1, reel, pousse: false };
  $('simuler').disabled = reel; $('lancer').disabled = !reel;
  $(reel ? 'lancer' : 'simuler').textContent = t('Arrêter');
  editeur.verrouiller(true);
  $('progInfo').textContent = t(reel ? 'La voiture roule. Espace arrête tout.' : 'Simulation. Espace arrête tout.');
  etapeSuivante();
}
function etapeSuivante() {
  if (etat.prog.e) deplacer(etat.prog.e.ds * (1 - etat.prog.fait), etat.prog.e.volant);     // termine pile au bon endroit
  const e = etat.traduit.etapes[++etat.prog.i];
  if (!e) return arreterProgramme('Terminé.');
  Object.assign(etat.prog, { e, t0: performance.now(), fait: 0, pousse: true });
  editeur.surligner(e.bloc);
  const transmettre = () => { if (etat.prog.reel) envoyer(commande()); };
  transmettre();
  etat.prog.minuterie = setTimeout(() => {
    if (!e.roue) return etapeSuivante();
    etat.prog.pousse = false; transmettre();
    etat.prog.minuterie = setTimeout(etapeSuivante, e.roue);
  }, e.ms);
}
export function suivreProgramme(dt) {
  const { e } = etat.prog, u = borner((performance.now() - etat.prog.t0) / (e.ms + e.roue), 0, 1);
  const fait = u * u * (3 - 2 * u), ds = e.ds * (fait - etat.prog.fait);
  etat.prog.fait = fait; deplacer(ds, e.volant);
  if (!etat.prog.reel && heurter()) return arreterProgramme('Choc : la voiture a touché un obstacle.');
  etat.vitesse = ds / dt; etat.gaz = etat.prog.pousse ? e.cran / CRANS : 0; etat.freine = !etat.prog.pousse;
  etat.direction = vers(etat.direction, e.volant, dt * 7);
  etat.roulis = etat.tangage = 0;
}
export function arreterProgramme(message = 'Arrêté.') {
  if (!etat.prog) return;
  clearTimeout(etat.prog.minuterie);
  const { reel } = etat.prog;
  etat.prog = null; etat.gaz = etat.vitesse = etat.direction = 0;
  if (reel) envoyer(commande());
  $('simuler').textContent = t('Simuler'); $('lancer').textContent = t('Lancer sur la voiture');
  $('simuler').disabled = false; $('lancer').disabled = etat.statut !== 'connecte';
  editeur.verrouiller(false); editeur.surligner(null);
  $('progInfo').textContent = t(message);
}
for (const [id, reel] of [['simuler', false], ['lancer', true]]) $(id).onclick = e => {
  e.currentTarget.blur();
  if (etat.prog) arreterProgramme(); else lancerProgramme(reel);
};
