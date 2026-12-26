// Le garage : modèle, couleurs et numéro.
import * as THREE from 'three';
import { $, etat } from './base.js';
import { enregistrer, reg } from './donnees.js';
import { rendu, scene } from './scene.js';
import { CARROSSERIES, PALETTES } from './carrosseries.js';
import { t } from './textes.js';
import { creerVoiture } from './voiture.js';

const nomFichier = (m, p) => `${m}-${p}`;
const vignettes = new Map();
function photographier(palette) {
  // Une petite photo de chaque modèle dans la couleur choisie, gardée en mémoire.
  const manquants = Object.keys(CARROSSERIES).filter(m => !vignettes.has(nomFichier(m, palette)));
  if (!manquants.length) return;
  const l = 264, h = 150, studio = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, l / h, 1, 200);
  studio.environment = scene.environment; studio.environmentIntensity = .5; studio.background = new THREE.Color(0xe6e2d6);
  const lampe = new THREE.DirectionalLight(0xffffff, 2.2); lampe.position.set(20, 30, 24); studio.add(lampe);
  cam.position.set(23, 13, 29); cam.lookAt(0, 2.3, 0);
  const cible = new THREE.WebGLRenderTarget(l, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(l * h * 4);
  const toile = document.createElement('canvas'); toile.width = l; toile.height = h;
  for (const m of manquants) {
    const v = creerVoiture({ ...reg.skin, modele: m, palette, faisceaux: false });
    studio.add(v.racine);
    rendu.setRenderTarget(cible); rendu.render(studio, cam);
    rendu.readRenderTargetPixels(cible, 0, 0, l, h, px); rendu.setRenderTarget(null);
    const image = toile.getContext('2d').createImageData(l, h);
    for (let y = 0; y < h; y++) image.data.set(px.subarray((h - 1 - y) * l * 4, (h - y) * l * 4), y * l * 4);   // la carte graphique lit de bas en haut
    toile.getContext('2d').putImageData(image, 0, 0);
    vignettes.set(nomFichier(m, palette), toile.toDataURL('image/jpeg', .85));
    v.detruire();
  }
  cible.dispose();
}
export function changerSkin(plus) {
  Object.assign(reg.skin, plus);
  etat.voiture.detruire();
  etat.voiture = creerVoiture(reg.skin);
  scene.add(etat.voiture.racine);
  afficherGarage(); enregistrer();
}
export function afficherGarage() {
  const { modele, palette, no } = reg.skin;
  if (etat.ecran === 'garage') photographier(palette);
  for (const b of $('modeles').children) {
    b.setAttribute('aria-checked', b.dataset.m === modele);
    const v = vignettes.get(nomFichier(b.dataset.m, palette));
    if (v) b.querySelector('img').src = v;
  }
  for (const b of $('couleurs').children) b.setAttribute('aria-checked', b.dataset.p === palette);
  $('nomCouleur').textContent = t(PALETTES[palette].nom);
  if (document.activeElement !== $('no')) $('no').value = no;
}
for (const [m, { nom }] of Object.entries(CARROSSERIES)) {
  const b = document.createElement('button');
  b.dataset.m = m; b.setAttribute('role', 'radio');
  b.innerHTML = `<img alt="" width="132" height="75"><span>${t(nom)}</span>`;
  b.onclick = () => changerSkin({ modele: m });
  $('modeles').append(b);
}
for (const [p, { nom, c }] of Object.entries(PALETTES)) {
  const b = document.createElement('button'), [x, y] = c.map(v => '#' + v.toString(16).padStart(6, '0'));
  b.dataset.p = p; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', t(nom)); b.title = t(nom);
  b.style.background = `linear-gradient(135deg, ${x} 0 62%, ${y} 62%)`;
  b.onclick = () => changerSkin({ palette: p });
  $('couleurs').append(b);
}
$('no').oninput = e => { const v = e.target.value.replace(/[^0-9]/g, '').slice(0, 2); e.target.value = v; if (v) changerSkin({ no: v }); };
