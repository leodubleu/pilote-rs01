// Le lieu où roule la voiture : chargement, départ et zones de choc.
import * as THREE from 'three';
import { etat, position } from './base.js';
import { reg } from './donnees.js';
import { scene } from './scene.js';
import { verifierProgramme } from './atelier.js';
import { batir } from './cartes.js';
import { creerChrono } from './chrono.js';
import { chargerFantome } from './jeu.js';

let zones = null;
export function charger(nom, pose) {
  etat.carte?.liberer();
  etat.carte = batir(nom, reg.circuits.find(c => 'perso:' + c.id === nom)); scene.add(etat.carte.groupe);
  scene.background = new THREE.Color(etat.carte.ciel);
  scene.fog = new THREE.Fog(etat.carte.ciel, ...etat.carte.brume);
  etat.chrono = etat.carte.courbe ? creerChrono(etat.carte.courbe) : null;
  dessinerZones(); placer(pose || etat.carte.depart); chargerFantome();
}
function placer({ x, z, cap: c }) {
  position.set(x, 0, z); etat.cap = etat.capCam = c; etat.vitesse = 0; etat.pret = false;
  etat.origineProg = { x, z, cap: c };
  etat.chrono?.remettre();
}
export function recentrer() { placer(etat.carte.depart); if (etat.ecran === 'atelier') verifierProgramme(); }
export function dessinerZones() {
  zones?.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); zones?.removeFromParent(); zones = null;
  if (!reg.debug.zones) return;
  zones = new THREE.Group();
  const trait = new THREE.LineBasicMaterial({ color: 0xe0187a, depthTest: false, transparent: true });
  for (const o of etat.carte.obstacles) {
    if (o.y >= 7) continue;
    const h = Math.min(o.h, 12), b = new THREE.LineSegments(new THREE.EdgesGeometry(o.r ? new THREE.CylinderGeometry(o.r, o.r, h, 16) : new THREE.BoxGeometry(o.l, h, o.p)), trait);
    b.position.set(o.x, h / 2, o.z); b.rotation.y = o.a || 0; zones.add(b);
  }
  scene.add(zones);
}
