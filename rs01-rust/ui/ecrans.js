// Le menu, les écrans et le passage de l'un à l'autre.
// Dans un même lieu la caméra vole d'un point à l'autre ; d'un lieu à l'autre, un voile passe.
import * as THREE from 'three';
import { $, etat, montrerPanneau, position } from './base.js';
import { enregistrer, reg } from './donnees.js';
import { calme, camera, regard, scene, visee } from './scene.js';
import { choisirProgramme, pointilles } from './atelier.js';
import { CARTES } from './cartes.js';
import { formater } from './chrono.js';
import { empreinte, vignette } from './circuits.js';
import { toutLacher } from './commandes.js';
import { ouvrirEditeur } from './dessin.js';
import { afficherGarage } from './garage.js';
import { charger } from './lieux.js';
import { ouvrirReglages } from './reglages.js';
import { t } from './textes.js';

const attendre = ms => new Promise(f => setTimeout(f, calme.matches ? 0 : ms));
let voyage = false, poseAvant = null;

async function changerLieu(nom, pose, pendant) {
  $('voile').classList.add('ouvert'); await attendre(240);
  charger(nom, pose); pendant?.(); etat.vol = null; etat.decal = visee();
  await new Promise(f => setTimeout(f, 60));                    // une image sous le voile, le temps de tout préparer
  $('voile').classList.remove('ouvert');
}
export function afficherEcran() {
  document.body.dataset.ecran = etat.ecran;
  montrerPanneau('menu', etat.ecran === 'menu'); montrerPanneau('garage', etat.ecran === 'garage');
  montrerPanneau('atelier', etat.ecran === 'atelier'); montrerPanneau('tableau', etat.ecran === 'conduite');
  montrerPanneau('editeur', etat.ecran === 'editeur'); montrerPanneau('plan', etat.ecran === 'editeur');
  for (const b of document.querySelectorAll('header [data-aller]')) b.setAttribute('aria-pressed', b.dataset.aller === etat.ecran);
  pointilles.visible = etat.ecran === 'atelier';
  scene.fog = etat.ecran === 'atelier' ? null : new THREE.Fog(etat.carte.ciel, ...etat.carte.brume);
  if (etat.ecran === 'garage') afficherGarage();
  if (etat.ecran === 'editeur') ouvrirEditeur();
  if (etat.ecran === 'atelier') { etat.origineProg = { x: position.x, z: position.z, cap: etat.cap }; choisirProgramme(reg.prog.actif); }
  if (etat.ecran === 'menu') etat.tour = etat.cap + .7;
}
export async function aller(vers) {
  if (vers === etat.ecran || voyage) return;
  voyage = true;
  document.activeElement?.blur?.(); toutLacher(); ouvrirReglages(false);
  etat.gaz = etat.vitesse = etat.direction = 0;
  if (etat.ecran === 'menu' || etat.ecran === 'conduite') etat.precedent = etat.ecran;
  const quitteGarage = etat.ecran === 'garage';
  if (vers === 'garage') poseAvant = etat.circuitTouche ? null : { x: position.x, z: position.z, cap: etat.cap };
  const basculer = () => { etat.ecran = vers; afficherEcran(); };
  if ((vers === 'garage' || quitteGarage) && !(etat.ecran === 'editeur' && etat.circuitTouche)) await changerLieu(vers === 'garage' ? 'garage' : reg.carte, vers === 'garage' ? null : poseAvant, basculer);
  else if (etat.ecran === 'editeur' && etat.circuitTouche) {
    // Le plan a changé : on rebâtit le lieu avec le nouveau tracé.
    reg.carte = 'perso:' + etat.circuitOuvert.id; etat.circuitTouche = false; listerCartes(); enregistrer();
    await changerLieu(vers === 'garage' ? 'garage' : reg.carte, null, basculer);
  } else {
    if (!calme.matches) etat.vol = { t: 0, p: camera.position.clone(), r: regard.clone() };
    etat.pret = false; etat.capCam = etat.cap; basculer();
  }
  voyage = false;
}
async function choisirCarte(nom) {
  if (nom === reg.carte || voyage) return;
  voyage = true; reg.carte = nom; afficherCartes(); enregistrer(); toutLacher();
  await changerLieu(nom, null, () => { etat.tour = etat.cap + .7; });
  voyage = false;
}
export function afficherCartes() { for (const b of $('cartes').children) b.setAttribute('aria-checked', b.dataset.c === reg.carte); }
const images_ = new Map();                    // empreinte du tracé -> petite image
export function listerCartes() {
  const carteBouton = (c, nom, texte, image) => {
    const b = document.createElement('button'), i = new Image(112, 70), s = document.createElement('span'), p = document.createElement('small');
    b.dataset.c = c; b.setAttribute('role', 'radio'); i.alt = ''; i.src = image; s.textContent = nom; p.textContent = texte; s.append(p);
    b.append(i, s); b.onclick = () => choisirCarte(c);
    return b;
  };
  $('cartes').replaceChildren(...Object.entries(CARTES).map(([c, { nom, texte }]) => carteBouton(c, t(nom), t(texte), `vignettes/${c}.jpg`)),
    ...reg.circuits.map(c => {
      const e = empreinte(c);
      if (!images_.has(e)) images_.set(e, vignette(c));
      const r = reg.records['perso:' + c.id];
      return carteBouton('perso:' + c.id, c.nom, r?.empreinte === e ? t('Record {t}', { t: formater(r.ms) }) : t('Ton circuit'), images_.get(e));
    }));
  afficherCartes();
}
listerCartes();

for (const b of document.querySelectorAll('[data-aller]')) b.onclick = () => aller(b.dataset.aller);
