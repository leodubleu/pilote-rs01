// Assemble l'appli : une image après l'autre, puis l'arrivée des données enregistrées.
import { $, borner, enKmh, etat, position } from './base.js';
import { adopter, reg } from './donnees.js';
import { angleMax } from './mesures.js';
import { ajuster, camera, placerCamera, rendu, scene, soleil, visee } from './scene.js';
import { lireManette } from './commandes.js';
import { conduire } from './conduite.js';
import { afficherFiche, afficherStatut, noter } from './connexion.js';
import { afficherDebug, compterImage } from './debogage.js';
import { afficherCartes, afficherEcran, listerCartes } from './ecrans.js';
import { changerSkin } from './garage.js';
import { afficherJeu, chargerFantome, chronometrer } from './jeu.js';
import { demarrer } from './liaison.js';
import { charger, dessinerZones, recentrer } from './lieux.js';
import { afficherExport, afficherMesures } from './reglages.js';
import { sons } from './sons.js';
import { creerVoiture } from './voiture.js';

function pas(dt) {
  lireManette();
  conduire(dt);
  chronometrer(dt);
  const roule = etat.ecran === 'conduite' || etat.prog, crisse = roule ? borner(Math.abs(etat.direction) * Math.abs(etat.vitesse) / 110 - .35, 0, 1) + (etat.freine && Math.abs(etat.vitesse) > 25 ? .5 : 0) : 0;
  sons.rouler(roule ? etat.vitesse : 0, roule ? Math.abs(etat.gaz) : 0, borner(crisse, 0, 1));
  if (Math.max(Math.abs(position.x), Math.abs(position.z)) > etat.carte.limite && etat.ecran === 'conduite') recentrer();
  etat.voiture.racine.position.copy(position);
  etat.voiture.racine.position.y = etat.carte.hauteur(position.x, position.z);
  etat.voiture.racine.rotation.y = etat.cap;
  etat.voiture.animer({ angle: etat.ecran === 'garage' ? .35 : -etat.direction * angleMax(etat.direction), avance: etat.vitesse * dt, roulis: etat.roulis, tangage: etat.tangage, phares: etat.phares, freine: etat.freine });
  soleil.position.set(position.x + etat.carte.soleil[0], etat.carte.soleil[1], position.z + etat.carte.soleil[2]);
  soleil.target.position.copy(position);
  placerCamera(dt);
  $('vitesse').textContent = enKmh(Math.abs(etat.vitesse) / 27.78);
  $('gaz').style.transform = `scaleX(${Math.abs(etat.gaz)})`;
}

await document.fonts.load('700 78px Saira').catch(() => {});   // le numéro est dessiné avec cette police
etat.voiture = creerVoiture(reg.skin);
scene.add(etat.voiture.racine);
charger(reg.carte); ajuster(); afficherCartes(); afficherJeu(); afficherDebug();
afficherEcran(); etat.decal = visee();
let avantT = performance.now();
rendu.setAnimationLoop(t => {
  const dt = borner((t - avantT) / 1000, .001, .05); avantT = t;
  compterImage();
  pas(dt);
  if (etat.ecran !== 'editeur') rendu.render(scene, camera);
});

function recevoirDonnees(lues) {
  if (lues) adopter(lues);
  afficherMesures(); changerSkin({}); afficherDebug(); listerCartes();
  if (etat.carte.nom !== reg.carte && etat.ecran !== 'garage') { charger(reg.carte); afficherEcran(); } else dessinerZones();
  chargerFantome(); afficherJeu();
  requestAnimationFrame(() => $('voile').classList.remove('ouvert'));
}
demarrer({ etat: afficherStatut, journal: m => noter(m.ligne), fiche: afficherFiche, exporte: afficherExport, donnees: m => recevoirDonnees(m.donnees) });
