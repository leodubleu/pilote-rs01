// Ce que tous les modules partagent : petites fonctions et état du moment.
import { Vector3 } from 'three';
import { decimales } from './textes.js';

export const $ = id => document.getElementById(id);
export const borner = (v, a, b) => Math.min(b, Math.max(a, v));
export const vers = (v, cible, pas) => v + borner(cible - v, -pas, pas);
export const enKmh = v => decimales(v.toFixed(1));
export const CRANS = 7;                  // la voiture ne connaît que 7 vitesses et 7 angles
export const PREMIER = 4;                // en dessous, le moteur n'a pas la force de la faire bouger

/** Tout ce qui change pendant l'utilisation et que plusieurs modules lisent. Rien n'en est enregistré. */
export const etat = {
  ecran: 'menu', precedent: 'menu',            // menu, conduite, garage, atelier ou editeur
  statut: 'deconnecte',                        // liaison avec la vraie voiture
  dernierOrdre: null,
  // Voiture à l'écran
  voiture: null, gaz: 0, direction: 0, vitesse: 0, cap: 0, roulis: 0, tangage: 0, freine: false, phares: false,
  // Commandes
  frein: false, pad: { nom: '', x: 0, y: 0, frein: false },
  // Lieu
  carte: null, chrono: null,
  // Caméra. `plan3d` : 0 derrière, 1 dessus, 2 devant. `cadre` : zone à montrer dans l'atelier.
  plan3d: 0, capCam: 0, pret: false, vol: null, decal: 0, tour: 2.4, cadre: { x: 0, z: 0, r: 60 },
  // Essai en cours : { cran, volant, roule, minuteries }
  test: null,
  // Programme en cours : { i, e, t0, fait, pousse, minuterie, reel }
  prog: null, traduit: { etapes: [], ms: 0 }, origineProg: { x: 0, z: 0, cap: 0 },
  // Éditeur de circuits
  circuitOuvert: null, circuitTouche: false,
};
export const position = new Vector3();

export function montrerPanneau(id, oui) { $(id).classList.toggle('ouvert', oui); $(id).inert = !oui; }
