// La scène 3D, la lumière et la caméra.
import * as THREE from 'three';
import { $, etat, position } from './base.js';
import { vueLibre } from './cartes.js';
import { RoomEnvironment } from './lib/RoomEnvironment.js';

export const rendu = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true });
rendu.shadowMap.enabled = true;
rendu.toneMapping = THREE.ACESFilmicToneMapping;
rendu.toneMappingExposure = 1.05;
export const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(rendu);
scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .38;
export const soleil = new THREE.DirectionalLight(0xfff0d8, 2.1);
soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 330 });
soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .06;
scene.add(soleil, soleil.target);
export const camera = new THREE.PerspectiveCamera(42, 1, 1, 8000);
export const regard = new THREE.Vector3(), voulu = new THREE.Vector3(), cibleR = new THREE.Vector3();
const suiviP = new THREE.Vector3(), suiviR = new THREE.Vector3();

const DECALAGE = { menu: 196, garage: 176, atelier: 208, conduite: 0, editeur: 190 };
export const calme = matchMedia('(prefers-reduced-motion: reduce)');
export const visee = () => Math.min(DECALAGE[etat.ecran], innerWidth * .23);

// Au garage, on fait tourner le plateau à la souris.
let prisePlateau = null;
$('scene').onpointerdown = e => { if (etat.ecran === 'garage') { prisePlateau = e.clientX; $('scene').setPointerCapture(e.pointerId); } };
$('scene').onpointermove = e => { if (prisePlateau !== null) { etat.cap += (e.clientX - prisePlateau) * .009; prisePlateau = e.clientX; } };
$('scene').onpointerup = $('scene').onpointercancel = () => { prisePlateau = null; };

export function placerCamera(dt) {
  let raideur = 5;
  if (etat.ecran === 'garage') {
    if (prisePlateau === null && !calme.matches) etat.cap += dt * .3;
    const r = Math.max(1, 1.25 / camera.aspect); voulu.set(0, 19 * r, 55 * r); cibleR.set(0, 8, 0);
  } else if (etat.ecran === 'menu') {
    if (!calme.matches) etat.tour += dt * .1;
    const r = 44 * Math.max(1, 1.2 / camera.aspect), x = position.x + Math.sin(etat.tour) * r, z = position.z + Math.cos(etat.tour) * r;
    const t = Math.max(.45, vueLibre(etat.carte.obstacles, position.x, position.z, x, z, 14));
    voulu.set(position.x + Math.sin(etat.tour) * r * t, 14 + (1 - t) * 20, position.z + Math.cos(etat.tour) * r * t); cibleR.set(position.x, 3, position.z);
    raideur = 2.5;
  } else if (etat.ecran === 'atelier') {
    // Vue d'ensemble, presque d'en haut pour voir par-dessus les murs.
    const c = etat.origineProg.cap, r = etat.cadre.r / Math.min(1, (innerWidth - 416) / innerHeight);
    voulu.set(etat.cadre.x - Math.sin(c) * r * .6, Math.max(125, r * 1.45), etat.cadre.z - Math.cos(c) * r * .6); cibleR.set(etat.cadre.x, 0, etat.cadre.z);
    raideur = 4;
  } else {
    // La caméra suit avec du retard : on voit bien la voiture pivoter.
    etat.capCam += (etat.cap - etat.capCam) * (1 - Math.exp(-dt * 2.2));
    const s = Math.sin(etat.capCam), c = Math.cos(etat.capCam), etroit = camera.aspect < 1 ? 1.5 : 1;
    const [recul, haut, cote, loin] = [[40, etat.carte.vue[0], 13, etat.carte.vue[1]], [1, 105, 0, 0], [-38, 14, 20, 0]][etat.plan3d];
    const dx = -s * recul * etroit + c * cote, dz = -c * recul * etroit - s * cote;
    // Un mur ou un meuble derrière : on se rapproche et on monte un peu.
    const t = etat.plan3d === 1 ? 1 : Math.max(.35, vueLibre(etat.carte.obstacles, position.x, position.z, position.x + dx, position.z + dz, haut));
    voulu.set(position.x + dx * t, haut * etroit + (1 - t) * 16, position.z + dz * t);
    cibleR.set(position.x + s * loin * t, 0, position.z + c * loin * t);
    raideur = 9;
  }
  const k = etat.pret ? 1 - Math.exp(-dt * raideur) : 1;
  suiviP.lerp(voulu, k); suiviR.lerp(cibleR, k); etat.pret = true;
  if (etat.vol) {
    etat.vol.t = Math.min(1, etat.vol.t + dt / 1.1);
    const e = etat.vol.t * etat.vol.t * (3 - 2 * etat.vol.t);
    camera.position.lerpVectors(etat.vol.p, suiviP, e); regard.lerpVectors(etat.vol.r, suiviR, e);
    if (etat.vol.t === 1) etat.vol = null;
  } else { camera.position.copy(suiviP); regard.copy(suiviR); }
  camera.lookAt(regard);
  // Le sujet reste au milieu de la place laissée libre par le panneau.
  etat.decal += (visee() - etat.decal) * (calme.matches ? 1 : 1 - Math.exp(-dt * 4.5));
  if (Math.abs(etat.decal) < .5) camera.clearViewOffset(); else camera.setViewOffset(innerWidth, innerHeight, -etat.decal, 0, innerWidth, innerHeight);
}
export function ajuster() {
  const l = innerWidth, h = innerHeight;
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.setSize(l, h, false);
  camera.aspect = l / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', ajuster);
