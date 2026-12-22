// Assemble une voiture : carrosserie, roues, numéro, phares. Même interface pour toutes.
import * as THREE from 'three';
import { Chantier, creerMateriaux, creerRoue, X, Y, Z } from './briques.js';
import { CARROSSERIES, PALETTES } from './carrosseries.js';

function numero(texte) {
  const cn = document.createElement('canvas'); cn.width = cn.height = 256;
  const g = cn.getContext('2d');
  g.fillStyle = '#fbfaf6'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
  g.fillStyle = '#15171a'; g.font = '700 150px Saira, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texte, 128, 140);
  const t = new THREE.CanvasTexture(cn); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function creerVoiture({ modele = 'gt', palette = 'jaune', no = '01', faisceaux = true } = {}) {
  const spec = CARROSSERIES[modele] || CARROSSERIES.gt;
  const mats = creerMateriaux((PALETTES[palette] || PALETTES.jaune).c);
  const racine = new THREE.Group(), caisse = new THREE.Group();
  racine.add(caisse);
  const c = new Chantier();
  spec.batir(c);
  caisse.add(c.livrer(mats));

  const tex = numero(no), [nx, ny, nz, r] = spec.numero;
  const matNo = new THREE.MeshStandardMaterial({ map: tex, roughness: .35, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), matNo);
    m.position.set(s * X(nx), Y(ny), Z(nz)); m.rotation.y = s * Math.PI / 2;
    caisse.add(m);
  }

  const roues = [];
  for (const [x, z, avant] of [[4.45, 21, 1], [-4.45, 21, 1], [4.45, 5, 0], [-4.45, 5, 0]]) {
    const pivot = new THREE.Group(), tourne = new THREE.Group(), roue = creerRoue(spec.roue, mats);
    pivot.position.set(X(x), 1.65, Z(z));
    if (x < 0) roue.rotation.y = Math.PI;
    tourne.add(roue); pivot.add(tourne); racine.add(pivot);
    roues.push({ pivot, tourne, avant });
  }
  const lampes = faisceaux ? [-1, 1].map(s => {
    const l = new THREE.SpotLight(0xfff3d6, 0, 160, .42, .7, 1.1);
    l.position.set(s * 3.2, 2.6, 11.4); l.target.position.set(s * 6, 0, 60);
    caisse.add(l, l.target);
    return l;
  }) : [];

  return {
    racine, caisse,
    animer({ angle = 0, avance = 0, roulis = 0, tangage = 0, phares = false, freine = false }) {
      for (const w of roues) { if (w.avant) w.pivot.rotation.y = angle; w.tourne.rotation.x += avance / 1.65; }
      caisse.rotation.set(tangage, 0, roulis);
      mats.phare.emissiveIntensity = phares ? 2.4 : .12;
      mats.feu.emissiveIntensity = freine ? 2.6 : phares ? 1 : .2;
      for (const l of lampes) l.intensity = phares ? 260 : 0;
    },
    detruire() {
      racine.traverse(o => o.geometry?.dispose()); Object.values(mats).forEach(m => m.dispose()); matNo.dispose(); tex.dispose();
      racine.removeFromParent();
    },
  };
}
