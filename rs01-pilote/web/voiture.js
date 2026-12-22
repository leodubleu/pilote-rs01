// Une GT jaune et noire en briques, dessinée pour ce projet.
// Unités : centimètres, aux dimensions du modèle 1/20. L'avant regarde vers +Z.
import * as THREE from 'three';

const JAUNE = 0xffc400, NOIR = 0x17181a;

function textureBriques() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#a9a9a9';
  g.fillRect(0, 0, 256, 3); g.fillRect(0, 64, 256, 3);
  g.fillRect(0, 0, 3, 64); g.fillRect(128, 64, 3, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 3.2, 1 / 1.92);     // une brique 2x4 vue de côté
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function creerVoiture() {
  const joints = textureBriques();
  const plastique = (color, plus = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: .5, clearcoatRoughness: .25, ...plus });
  const jaune = plastique(JAUNE), jauneB = plastique(JAUNE, { map: joints });
  const noir = plastique(NOIR);
  const verre = plastique(0x0b0d10, { roughness: .08, clearcoat: 1 });
  const phare = new THREE.MeshStandardMaterial({ color: 0xf4f6ff, emissive: 0xdfe8ff, emissiveIntensity: .15 });
  const feu = new THREE.MeshStandardMaterial({ color: 0xb01010, emissive: 0xff1500, emissiveIntensity: .25 });

  const racine = new THREE.Group();     // au sol
  const caisse = new THREE.Group();     // penche et plonge
  racine.add(caisse);
  const plots = { [JAUNE]: [], [NOIR]: [] };

  const poser = (geo, mat, x = 0, y = 0, z = 0, parent = caisse) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const bloc = (l, h, p, mat, x, y, z, parent) => poser(new THREE.BoxGeometry(l, h, p), mat, x, y + h / 2, z, parent);
  // Extrusion d'un profil (z, y) sur la largeur, de x0 à x1.
  const profil = (dessin, x0, x1, mat, pincer) => {
    const s = new THREE.Shape();
    dessin(s);
    const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 20 });
    g.rotateY(-Math.PI / 2);            // (z,y,prof) -> (-prof, y, z)
    g.translate(x1, 0, 0);
    if (pincer) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * pincer(p.getY(i)));
      g.computeVertexNormals();
    }
    return poser(g, mat);
  };
  const rangee = (xs, zs, y, couleur = JAUNE) => { for (const x of xs) for (const z of zs) plots[couleur].push([x, y, z]); };

  // Châssis, lame avant, extracteur
  bloc(7.4, .5, 21, noir, 0, .55, 0);
  bloc(8.9, .32, 2.2, noir, 0, .55, 10.6);
  bloc(7.8, .32, 1.6, noir, 0, .8, -11);
  for (const x of [-2.4, -.8, .8, 2.4]) bloc(.22, 1.1, 1.8, noir, x, .6, -10.9);

  // Flancs : une seule pièce par côté, passages de roue compris
  const flanc = s => {
    s.moveTo(-11.2, 1.1);
    s.lineTo(-8.55, 1.1); s.absarc(-6.6, 1.65, 2.02, Math.PI + .27, -.27, true);
    s.lineTo(4.65, 1.1); s.absarc(6.6, 1.65, 2.02, Math.PI + .27, -.27, true);
    s.lineTo(11.2, 1.1); s.lineTo(11.1, 1.9); s.lineTo(9.3, 3.35);
    s.lineTo(7.4, 4); s.lineTo(4.8, 3.85); s.lineTo(2.6, 3.1); s.lineTo(-1.6, 3.1);
    s.lineTo(-4.2, 4.15); s.lineTo(-9.6, 4.3); s.lineTo(-11.2, 3.7);
    s.closePath();
  };
  profil(flanc, 2.5, 4.45, jauneB);
  profil(flanc, -4.45, -2.5, jauneB);

  // Bas de caisse et prises d'air
  for (const c of [-1, 1]) {
    bloc(.5, .7, 8.6, noir, c * 4.45, .7, 0);
    const p = bloc(.14, 1.1, 2.6, noir, c * 4.45, 2, -2.9);
    p.rotation.x = -.25;
    bloc(1.3, .3, .5, noir, c * 4.1, 3.55, 1.9);              // rétroviseurs
    bloc(.9, .75, .5, jaune, c * 4.6, 3.5, 1.9);
  }

  // Capot, calandre, pont arrière
  profil(s => { s.moveTo(1.5, 1); s.lineTo(11.3, 1); s.lineTo(11.3, 1.6); s.lineTo(9.8, 2.35); s.lineTo(3.6, 3.35); s.lineTo(1.5, 3.4); s.closePath(); }, -2.5, 2.5, jauneB);
  bloc(4.6, .55, .2, noir, 0, 1.05, 11.3);
  bloc(1.1, .5, .2, noir, 3.4, 1.2, 11.2); bloc(1.1, .5, .2, noir, -3.4, 1.2, 11.2);
  const capot = bloc(1.6, .1, 4.6, noir, 0, 2.84, 6.5); capot.rotation.x = .16;
  profil(s => { s.moveTo(-11.1, 1.2); s.lineTo(-2, 1.2); s.lineTo(-2, 3.7); s.lineTo(-10.6, 3.7); s.lineTo(-11.1, 3.3); s.closePath(); }, -2.5, 2.5, noir);
  for (let i = 0; i < 5; i++) bloc(3.9, .16, .5, noir, 0, 3.72, -9.8 + i * .95);

  // Habitacle vitré, montants, toit
  const serrer = y => 1 - Math.max(0, y - 3) * .1;
  profil(s => { s.moveTo(4.4, 3); s.lineTo(.6, 5.25); s.lineTo(-2.6, 5.35); s.lineTo(-6.6, 3.8); s.lineTo(-6.6, 3); s.closePath(); }, -3.35, 3.35, verre, serrer);
  bloc(4.9, .32, 3.4, jaune, 0, 5.28, -1);
  profil(s => { s.moveTo(-2.6, 5.5); s.lineTo(-7.4, 4.1); s.lineTo(-7.4, 3.8); s.lineTo(-2.6, 5.1); s.closePath(); }, -.8, .8, jaune);
  for (const c of [-1, 1]) {
    const m = bloc(.3, .3, 4.5, noir, c * 2.86, 4, 2.45); m.rotation.x = .54;
  }

  // Aileron
  bloc(9, .24, 2, noir, 0, 6.05, -10.6).rotation.x = -.08;
  for (const c of [-1, 1]) {
    bloc(.24, 1.25, 2.3, jaune, c * 4.55, 5.5, -10.6);
    bloc(.3, 2.2, .9, noir, c * 1.7, 3.9, -10.3);
  }

  // Optiques
  for (const c of [-1, 1]) {
    const p = bloc(1.5, .28, 1, phare, c * 3.5, 2.62, 10.05); p.rotation.x = .68; p.rotation.z = c * -.06;
    bloc(1.6, .34, .14, feu, c * 3.4, 3.1, -11.22);
  }
  bloc(4.6, .12, .14, feu, 0, 3.05, -11.12);

  // Numéro sur les portes
  const cn = document.createElement('canvas'); cn.width = cn.height = 128;
  const g = cn.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = '#15171a'; g.font = '700 78px Saira, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('01', 64, 70);
  const tn = new THREE.CanvasTexture(cn); tn.colorSpace = THREE.SRGBColorSpace;
  for (const c of [-1, 1]) {
    const m = poser(new THREE.CircleGeometry(.82, 32), new THREE.MeshStandardMaterial({ map: tn, roughness: .4 }), c * 4.47, 2.15, .5);
    m.rotation.y = c * Math.PI / 2; m.castShadow = false;
  }

  // Plots de briques
  rangee([-1.6, -.8, 0, .8, 1.6], [-2.2, -1.4, -.6, .2], 5.6);
  for (const c of [-1, 1]) {
    rangee([c * 3.1, c * 3.9], [-9, -8.2, -7.4, -6.6, -5.8], 4.22);
    rangee([c * 3.1, c * 3.9], [5.4, 6.2, 7], 3.92);
    rangee([c * 3.1, c * 3.9], [-.8, 0, .8, 1.6], 3.1);
  }
  const gp = new THREE.CylinderGeometry(.24, .24, .18, 14);
  for (const [couleur, liste] of Object.entries(plots)) {
    if (!liste.length) continue;
    const im = new THREE.InstancedMesh(gp, +couleur === JAUNE ? jaune : noir, liste.length);
    const m4 = new THREE.Matrix4();
    liste.forEach(([x, y, z], i) => im.setMatrixAt(i, m4.makeTranslation(x, y + .07, z)));
    im.castShadow = im.receiveShadow = true;
    caisse.add(im);
  }

  // Roues
  const pneu = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: .9 });
  const jante = plastique(0x3a3d42, { metalness: .5 });
  const roues = [];
  for (const [x, z, avant] of [[3.55, 6.6, 1], [-3.55, 6.6, 1], [3.5, -6.6, 0], [-3.5, -6.6, 0]]) {
    const pivot = new THREE.Group(), tourne = new THREE.Group();
    pivot.position.set(x, 1.65, z);
    racine.add(pivot); pivot.add(tourne);
    const c = Math.sign(x);
    poser(new THREE.CylinderGeometry(1.65, 1.65, 1.6, 40), pneu, 0, 0, 0, tourne).rotation.z = Math.PI / 2;
    poser(new THREE.CylinderGeometry(1.14, 1.14, .1, 32), noir, c * .8, 0, 0, tourne).rotation.z = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Group(); b.rotation.x = i * Math.PI * 2 / 5;
      poser(new THREE.BoxGeometry(.14, 1.1, .3), jante, c * .88, .55, 0, b);
      tourne.add(b);
    }
    poser(new THREE.CylinderGeometry(.26, .26, .2, 16), jaune, c * .92, 0, 0, tourne).rotation.z = Math.PI / 2;
    roues.push({ pivot, tourne, avant });
  }

  // Faisceaux
  const faisceaux = [-1, 1].map(c => {
    const l = new THREE.SpotLight(0xfff3d6, 0, 160, .42, .7, 1.1);
    l.position.set(c * 3.4, 3, 11); l.target.position.set(c * 6, 0, 60);
    caisse.add(l, l.target);
    return l;
  });

  return {
    racine, caisse,
    animer({ direction, avance, roulis, tangage, phares, freine }) {
      for (const r of roues) {
        if (r.avant) r.pivot.rotation.y = -direction * .48;
        r.tourne.rotation.x += avance / 1.65;
      }
      caisse.rotation.set(tangage, 0, roulis);
      caisse.position.y = .05;
      phare.emissiveIntensity = phares ? 2.4 : .15;
      feu.emissiveIntensity = freine ? 3 : phares ? 1.1 : .25;
      for (const l of faisceaux) l.intensity = phares ? 260 : 0;
    },
  };
}
