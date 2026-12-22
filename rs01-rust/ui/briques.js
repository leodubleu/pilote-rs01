// Éléments de construction, à l'échelle réelle : 1 tenon = 8 mm, 1 plaque = 3,2 mm.
// Repère d'une voiture : x en tenons (0 au milieu, + à gauche), z en tenons
// (0 à l'arrière, 26 à l'avant), y en plaques au-dessus du châssis.
import * as THREE from 'three';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';

export const P = .8, H = .32, SOL = .75;
export const X = n => n * P, Z = n => (n - 13) * P, Y = n => SOL + n * H;
const JEU = .012, BISEAU = .035;

export class Chantier {
  constructor() { this.lots = {}; }

  poser(geo, mat, matrice) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (matrice) { g = g === geo ? g.clone() : g; g.applyMatrix4(matrice); }
    for (const nom of Object.keys(g.attributes)) if (nom !== 'position' && nom !== 'normal') g.deleteAttribute(nom);
    if (matrice && matrice.determinant() < 0) {          // miroir : on retourne les faces
      for (const a of [g.attributes.position, g.attributes.normal]) for (let i = 0; i < a.count; i += 3) {
        const t = [a.getX(i), a.getY(i), a.getZ(i)];
        a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, ...t);
      }
    }
    (this.lots[mat] ??= []).push(g);
  }

  // Profil (z, y) extrudé de x0 à x1, arêtes adoucies comme du plastique moulé.
  profil(points, x0, x1, mat, biseau = BISEAU) {
    const s = new THREE.Shape();
    if (typeof points === 'function') points(s);
    else points.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](Z(z), Y(y)));
    const l = Math.abs(X(x1) - X(x0)) - 2 * JEU;
    const g = new THREE.ExtrudeGeometry(s, { depth: l - 2 * biseau, bevelThickness: biseau, bevelSize: biseau, bevelOffset: -biseau - JEU, bevelSegments: 1, curveSegments: 14 });
    g.rotateY(-Math.PI / 2);
    g.translate(Math.max(X(x0), X(x1)) - JEU - biseau, 0, 0);
    this.poser(g, mat);
  }
  // Le même profil découpé en pièces de `pas` tenons : on voit les joints.
  rang(points, x0, x1, mat, pas = 2) { for (let x = x0; x < x1 - .01; x += pas) this.profil(points, x, Math.min(x + pas, x1), mat); }

  bloc(x0, x1, z0, z1, y0, h, mat, biseau) { this.profil([[z0, y0], [z1, y0], [z1, y0 + h], [z0, y0 + h]], x0, x1, mat, biseau); }
  tenons(x0, x1, z0, z1, y, mat) {
    for (let x = x0 + .5; x < x1; x++) for (let z = z0 + .5; z < z1; z++) this.cylindre(x, y, z, .24, .17, mat);
  }
  // Brique ou plaque avec ses tenons.
  brique(x0, x1, z0, z1, y0, h, mat) { this.bloc(x0, x1, z0, z1, y0, h, mat); this.tenons(x0, x1, z0, z1, y0 + h, mat); }
  cylindre(x, y, z, r, h, mat, axe = 'y', seg = 16, r2 = r) {
    const g = new THREE.CylinderGeometry(r2, r, h, seg);
    if (axe === 'y') g.translate(0, h / 2, 0);
    if (axe === 'z') g.rotateX(Math.PI / 2);
    if (axe === 'x') g.rotateZ(Math.PI / 2);
    this.poser(g, mat, new THREE.Matrix4().makeTranslation(X(x), Y(y), Z(z)));
  }
  barre([x, y, z], [x2, y2, z2], ep, mat, rond) {
    const a = new THREE.Vector3(X(x), Y(y), Z(z)), b = new THREE.Vector3(X(x2), Y(y2), Z(z2)), d = b.clone().sub(a);
    const g = rond ? new THREE.CylinderGeometry(ep / 2, ep / 2, d.length(), 10) : new THREE.BoxGeometry(ep, d.length() + ep * .6, ep);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    this.poser(g, mat, new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)));
  }
  quad(a, b, c, d, mat) {
    const g = new THREE.BufferGeometry(), v = [a, b, c, a, c, d].flatMap(([x, y, z]) => [X(x), Y(y), Z(z)]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    this.poser(g, mat);
  }
  grille(x0, x1, z0, z1, y, mat = 'noir') {
    this.bloc(x0, x1, z0, z1, y, .35, mat);
    for (let z = z0 + .25; z < z1 - .1; z += .5) this.bloc(x0 + .1, x1 - .1, z, z + .22, y + .35, .55, mat, .01);
  }
  // Tout ce que `f` pose est répété de l'autre côté.
  symetrie(f) {
    const demi = new Chantier(); f(demi);
    const m = new THREE.Matrix4().makeScale(-1, 1, 1);
    for (const [mat, gs] of Object.entries(demi.lots)) for (const g of gs) { this.poser(g, mat); this.poser(g, mat, m); }
  }

  livrer(mats) {
    const groupe = new THREE.Group();
    for (const [nom, gs] of Object.entries(this.lots)) {
      const m = new THREE.Mesh(mergeGeometries(gs), mats[nom]);
      m.castShadow = nom !== 'verre'; m.receiveShadow = true;
      if (nom === 'verre') m.renderOrder = 2;
      groupe.add(m);
    }
    return groupe;
  }
}

const plastique = (color, plus = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .3, clearcoat: .6, clearcoatRoughness: .22, ...plus });
export function creerMateriaux([c1, c2, c3]) {
  return {
    c1: plastique(c1), c2: plastique(c2), c3: plastique(c3),
    noir: plastique(0x141517), gris: plastique(0x6d7278), clair: plastique(0xa9adb2),
    metal: new THREE.MeshStandardMaterial({ color: 0xc3c7cc, metalness: .9, roughness: .28 }),
    verre: new THREE.MeshPhysicalMaterial({ color: 0x10161c, roughness: .05, clearcoat: 1, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false }),
    phare: new THREE.MeshPhysicalMaterial({ color: 0xeaf2ff, roughness: .1, clearcoat: 1, emissive: 0xdfe8ff, emissiveIntensity: .12 }),
    feu: new THREE.MeshPhysicalMaterial({ color: 0xc01212, roughness: .15, clearcoat: 1, emissive: 0xff1500, emissiveIntensity: .2 }),
    orange: new THREE.MeshPhysicalMaterial({ color: 0xff7a10, roughness: .15, clearcoat: 1 }),
    pneu: new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: .88 }),
  };
}

/* ---------- Roue : pneu sculpté, jante au choix ---------- */
export function creerRoue(style, mats) {
  const c = new Chantier(), R = 1.65, L = .74;
  const pose = (g, mat) => c.poser(g, mat);
  const tour = (pts, mat, seg = 44) => { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg); g.rotateZ(-Math.PI / 2); pose(g, mat); };
  tour([[1.14, -L], [1.5, -L], [R - .03, -L + .14], [R - .03, L - .14], [1.5, L], [1.14, L], [1.14, -L]], 'pneu');
  for (let i = 0; i < 26; i++) for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(.6, .06, .2);
    g.rotateY(s * .35); g.translate(s * .36, R - .02, 0); g.rotateX((i + (s > 0 ? .5 : 0)) / 26 * Math.PI * 2); pose(g, 'pneu');
  }
  tour([[1.14, L - .02], [1.14, L + .04], [1.02, L + .04], [.96, L - .22], [.96, -L]], style.jante);
  const rayon = (n, larg, creux, paire = 0) => {
    for (let i = 0; i < n; i++) for (const d of paire ? [-paire, paire] : [0]) {
      const g = new THREE.BoxGeometry(.12, .86, larg); g.translate(L - creux, .56, d); g.rotateX(i / n * Math.PI * 2); pose(g, style.jante);
    }
  };
  if (style.forme === 'cinq') rayon(5, .3, .06);
  if (style.forme === 'double') rayon(5, .13, .06, .14);
  if (style.forme === 'multi') rayon(12, .1, .08);
  if (style.forme === 'pleine') { tour([[0, L - .1], [.96, L - .16], [.96, L - .24], [0, L - .24]], style.jante); for (let i = 0; i < 8; i++) { const g = new THREE.CylinderGeometry(.13, .13, .05, 12); g.rotateZ(Math.PI / 2); g.translate(L - .1, .66, 0); g.rotateX(i / 8 * Math.PI * 2); pose(g, 'noir'); } }
  tour([[0, L + .06], [.24, L + .06], [.3, L - .04], [.3, L - .3]], style.moyeu || 'gris', 20);
  const disque = new THREE.CylinderGeometry(.82, .82, .06, 32); disque.rotateZ(Math.PI / 2); disque.translate(L - .34, 0, 0); pose(disque, 'metal');
  const fond = new THREE.CylinderGeometry(1.1, 1.1, .05, 28); fond.rotateZ(Math.PI / 2); fond.translate(L - .5, 0, 0); pose(fond, 'noir');
  return c.livrer(mats);
}
