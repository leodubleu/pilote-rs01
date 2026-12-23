// Les lieux, à l'échelle de la voiture (1 unité = 1 cm). Chacun est bâti à l'ouverture et
// libéré quand on le quitte. Un obstacle : { x, z, l, p, a, h, y } (boîte tournée de `a`) ou { x, z, r, h, y }.
import * as THREE from 'three';
import { OBJETS, PISTE, peindreHerbe, peindreRoute, tracerCourbe } from './circuits.js';

function toile(l, h, dessin, repete) {
  const c = document.createElement('canvas'); c.width = l; c.height = h;
  dessin(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  if (repete) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repete); }
  return t;
}
const hasard = n => () => (n = (n * 16807) % 2147483647) / 2147483647;

function parquet(l, p, tons = ['#c9a878', '#c2a070', '#d0b083', '#bd9a69', '#cbab7d']) {
  return toile(1024, 1024, g => {
    const alea = hasard(7);
    for (let r = 0; r < 8; r++) for (let k = -1; k < 3; k++) {
      const x = k * 512 + (r % 2) * 256 + (r % 3) * 60, y = r * 128;
      g.fillStyle = tons[Math.floor(alea() * 5)]; g.fillRect(x, y, 512, 128);
      g.strokeStyle = 'rgba(90,60,25,.10)'; g.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) { const v = y + alea() * 128; g.beginPath(); g.moveTo(x, v); g.bezierCurveTo(x + 170, v + 8 * alea(), x + 340, v - 8 * alea(), x + 512, v); g.stroke(); }
      g.fillStyle = 'rgba(70,45,20,.45)'; g.fillRect(x, y, 512, 2); g.fillRect(x, y, 2, 128);
    }
  }, [l / 110, p / 110]);
}

/** Outils communs : poser un objet et, si besoin, son obstacle. */
function atelier() {
  const groupe = new THREE.Group(), obstacles = [], mats = new Map();
  const mat = (couleur, rugosite = .7, plus) => {
    const cle = couleur + '|' + rugosite;
    if (plus) return new THREE.MeshStandardMaterial({ color: couleur, roughness: rugosite, ...plus });
    if (!mats.has(cle)) mats.set(cle, new THREE.MeshStandardMaterial({ color: couleur, roughness: rugosite }));
    return mats.get(cle);
  };
  const boiteGeo = new THREE.BoxGeometry(1, 1, 1);
  const poser = (geo, m, x, y, z, a = 0) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = a; o.castShadow = o.receiveShadow = true; groupe.add(o); return o;
  };
  /** Boîte posée à la hauteur `y`. Elle bloque la voiture si son dessous est à moins de 7 cm du sol. */
  const boite = (m, x, z, l, h, p, { y = 0, a = 0, libre = false } = {}) => {
    const o = poser(boiteGeo, m, x, y + h / 2, z, a); o.scale.set(l, h, p);
    if (!libre) obstacles.push({ x, z, l, p, a, h: y + h, y });
    return o;
  };
  const rond = (m, x, z, r, h, { y = 0, haut = r, libre = false } = {}) => {
    const o = poser(new THREE.CylinderGeometry(haut, r, h, r > 15 ? 64 : 24), m, x, y + h / 2, z);
    if (!libre) obstacles.push({ x, z, r: Math.max(r, haut), h: y + h, y });
    return o;
  };
  const sol = (map, x, z, l, p, y = 0, rugosite = .62) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(l, p), new THREE.MeshStandardMaterial({ map, roughness: rugosite }));
    o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; groupe.add(o); return o;
  };
  return { groupe, obstacles, mat, poser, boite, rond, sol };
}

/* ---------- Carte vierge : un sol gradué, pour vérifier distances et virages ---------- */
function vierge() {
  const o = atelier(), T = 6000;
  o.sol(toile(1024, 1024, g => {
    g.fillStyle = '#e9e7e0'; g.fillRect(0, 0, 1024, 1024);
    const e = 1024 / 100;                                   // le motif couvre 1 m
    g.fillStyle = '#cfccc2'; for (let i = 0; i < 10; i++) { g.fillRect(i * 10 * e - .7, 0, 1.4, 1024); g.fillRect(0, i * 10 * e - .7, 1024, 1.4); }
    g.fillStyle = '#9c998f'; for (const v of [0, 1021]) { g.fillRect(v, 0, 3, 1024); g.fillRect(0, v, 1024, 3); }
  }, [T / 100, T / 100]), 0, 0, T, T, 0, .85);
  // Repères tous les mètres, dans les deux sens.
  for (let i = -5; i <= 5; i++) for (const [x, z] of [[i, 0], [0, i]]) {
    if (!i && z !== 0) continue;
    if (!i && x === 0 && o.zero) continue;
    if (!i) o.zero = true;
    const t = toile(256, 128, g => { g.fillStyle = '#6d6a62'; g.font = '600 74px Saira, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(i ? `${Math.abs(i)} m` : '0', 10, 20); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.set(-Math.PI / 2, 0, Math.PI); m.position.set(x * 100 - 11, .06, z * 100 + 6); o.groupe.add(m);
  }
  return { ...o, depart: { x: 0, z: 0, cap: 0 }, ciel: 0xe9e7e0, brume: [350, 1300], limite: 2500, soleil: [40, 110, -45] };
}

/* ---------- La maison : salon, cuisine et chambre autour d'un couloir ---------- */
function maison() {
  const o = atelier(), { mat, boite, rond, sol } = o;
  const MUR = 95, blanc = mat(0xf1ece2, .9), plinthe = mat(0xfbf9f4, .6);
  const bois = mat(0x9a6b3f, .55), clair = mat(0xd9b98a, .6), noir = mat(0x23262b, .5), metal = mat(0xb9bdc2, .35);

  // Sols : salon à gauche, cuisine en haut à droite, chambre en bas à droite.
  sol(parquet(560, 620), -170, 0, 560, 620);
  sol(toile(512, 512, g => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#dfe3e2' : '#8fa5a4'; g.fillRect(i * 128, j * 128, 128, 128); g.strokeStyle = '#f4f4f1'; g.lineWidth = 4; g.strokeRect(i * 128, j * 128, 128, 128); }
  }, [340 / 120, 300 / 120]), 280, -160, 340, 300, 0, .3);
  sol(toile(256, 256, g => {
    const alea = hasard(11); g.fillStyle = '#5b7392'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) { g.fillStyle = alea() > .5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.08)'; g.fillRect(alea() * 256, alea() * 256, 2, 2); }
  }, [6, 6]), 280, 150, 340, 320, 0, 1);

  const mur = (x, z, l, p) => { boite(blanc, x, z, l, MUR, p); boite(plinthe, x, z, l + 1.6, 7, p + 1.6, { libre: true }); };
  mur(0, -315, 916, 10); mur(0, 315, 916, 10); mur(-455, 0, 10, 620); mur(455, 0, 10, 620);
  // Cloison salon : deux portes de 90 cm. Cloison cuisine / chambre : pleine, avec un passage au fond.
  mur(115, -262.5, 10, 95); mur(115, -15, 10, 220); mur(115, 247.5, 10, 125);
  mur(240, -5, 240, 10);

  // Salon
  sol(toile(512, 384, g => {
    g.fillStyle = '#a5402f'; g.fillRect(0, 0, 512, 384); g.strokeStyle = '#efe0c2'; g.lineWidth = 10; g.strokeRect(24, 24, 464, 336);
    g.lineWidth = 4; g.strokeRect(44, 44, 424, 296); g.fillStyle = '#e0a13c';
    for (let i = 0; i < 5; i++) { g.save(); g.translate(96 + i * 80, 192); g.rotate(Math.PI / 4); g.fillRect(-22, -22, 44, 44); g.restore(); }
  }), -215, 40, 260, 190, .15, 1);
  const tissu = mat(0x4a6b63, .95), coussin = mat(0xe0a13c, .95);
  boite(tissu, -390, 40, 90, 40, 220, { y: 0 }); boite(tissu, -430, 40, 28, 78, 220, { libre: true });
  for (const s of [-1, 1]) { boite(tissu, -390, 40 + s * 102, 90, 58, 20, { libre: true }); boite(coussin, -400, 40 + s * 62, 14, 34, 38, { y: 40, libre: true }); }
  const pieds = (m, x, z, l, p, h, e = 5) => { for (const i of [-1, 1]) for (const j of [-1, 1]) boite(m, x + i * (l / 2 - e), z + j * (p / 2 - e), e, h, e); };
  pieds(bois, -250, 40, 60, 110, 38); boite(bois, -250, 40, 60, 4, 110, { y: 38 });       // on roule dessous
  boite(mat(0xb8473a, .7), -250, 20, 16, 3, 22, { y: 42 }); rond(mat(0xf3efe6, .4), -246, 62, 4, 9, { y: 42 });
  boite(clair, -170, -286, 180, 42, 44); boite(noir, -170, -290, 130, 74, 5, { y: 45, libre: true });
  rond(mat(0xc9694a, .8), -410, -270, 20, 34, { haut: 24 });
  for (let i = 0; i < 9; i++) { const f = o.poser(new THREE.SphereGeometry(1, 14, 10), mat(i % 2 ? 0x3f7a4a : 0x2f6640, .85), -410 + Math.cos(i * 2.4) * 17, 58 + (i % 3) * 16, -270 + Math.sin(i * 2.4) * 17); f.scale.set(15, 22, 15); }
  // Table à manger : quatre chaises, donc un vrai slalom de pieds.
  pieds(bois, -130, 220, 170, 90, 70, 7); boite(bois, -130, 220, 170, 5, 90, { y: 70 });
  for (const [x, z, s] of [[-170, 160, -1], [-90, 160, -1], [-170, 280, 1], [-90, 280, 1]]) {
    pieds(clair, x, z, 40, 40, 42, 4); boite(clair, x, z, 40, 4, 40, { y: 42 }); boite(clair, x, z + s * 18, 40, 38, 4, { y: 46 });
  }

  // Cuisine
  const meuble = mat(0x2f4a5c, .5), plan = mat(0xe9e2d3, .35);
  boite(meuble, 300, -282, 300, 84, 56); boite(plan, 300, -281, 302, 4, 60, { y: 84, libre: true });
  for (let i = 0; i < 5; i++) boite(metal, 180 + i * 60, -253, 22, 2, 2, { y: 70, libre: true });
  boite(metal, 424, -190, 54, 170, 60);
  boite(meuble, 290, -140, 120, 80, 50); boite(plan, 290, -140, 132, 4, 62, { y: 80, libre: true });
  for (const x of [255, 325]) { rond(noir, x, -92, 2, 56, { haut: 2 }); rond(noir, x, -92, 13, 2, { libre: true }); rond(coussin, x, -92, 16, 6, { y: 56 }); }
  rond(mat(0x7c8a8c, .4), 425, -110, 14, 40, { haut: 16 });

  // Chambre
  boite(bois, 365, 215, 170, 26, 150); boite(plinthe, 362, 215, 160, 18, 144, { y: 26, libre: true });
  boite(mat(0xd05a3c, .95), 335, 215, 108, 20, 148, { y: 27, libre: true }); boite(bois, 447, 215, 8, 70, 150, { libre: true });
  for (const s of [-1, 1]) boite(plinthe, 418, 215 + s * 36, 34, 12, 54, { y: 44, libre: true });
  boite(clair, 200, 290, 110, 74, 42); boite(noir, 200, 268, 1.5, 60, 1, { y: 7, libre: true });
  pieds(clair, 385, 30, 110, 50, 70, 5); boite(clair, 385, 30, 112, 4, 52, { y: 70 });
  // Jouets : des briques géantes et un petit tremplin de slalom.
  const tons = [0xd23b2e, 0xf2b81f, 0x2463a8, 0x2f9455].map(c => mat(c, .4));
  const brique = (i, x, z, a, y = 0) => {
    boite(tons[i % 4], x, z, 12.8, 5.8, 6.4, { a, y });
    for (const u of [-4.8, -1.6, 1.6, 4.8]) for (const v of [-1.6, 1.6]) rond(tons[i % 4], x + u * Math.cos(a) + v * Math.sin(a), z - u * Math.sin(a) + v * Math.cos(a), 1, .9, { y: y + 5.8, libre: true });
  };
  [[185, 60, .3], [215, 95, 1.2], [178, 130, 2], [240, 60, .8], [205, 160, 2.6]].forEach(([x, z, a], i) => brique(i, x, z, a));
  brique(2, 186, 61, 1.1, 5.8);
  [[-20, -190, .2], [-60, -150, 1], [-20, -110, .5], [-60, -70, 1.4]].forEach(([x, z, a], i) => brique(i + 1, x, z, a));
  return { ...o, depart: { x: 35, z: 25, cap: -Math.PI / 2 }, vue: [16, 22], ciel: 0xd8cdbb, brume: [900, 2600], limite: 460, soleil: [60, 150, 40] };
}

/* ---------- Le circuit : un tapis posé sur le parquet ----------
   Sans argument, celui d'origine. Avec un circuit dessiné dans l'éditeur, le tapis prend sa taille. */
function circuit(perso) {
  const o = atelier(), { obstacles, poser } = o, courbe = tracerCourbe(perso?.points || PISTE);
  let [cx, cz, L, H] = [0, 0, 520, 340];
  if (perso) {
    const p = [...courbe.getSpacedPoints(200).map(q => [q.x, q.z]), ...perso.objets.map(q => [q.x, q.z])], xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; L = x1 - x0 + 110; H = z1 - z0 + 110;
  }
  o.sol(parquet(3000, 3000), 0, 0, 3000, 3000, -.4);
  const E = Math.min(4, 4096 / Math.max(L, H));                              // pixels par cm
  const tapis = toile(Math.round(L * E), Math.round(H * E), g => { g.scale(E, E); g.translate(L / 2 - cx, H / 2 - cz); peindreHerbe(g, cx - L / 2, cz - H / 2, L, H); peindreRoute(g, courbe); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(L, .4, H), [0, 0, 1, 0, 0, 0].map(h => new THREE.MeshStandardMaterial(h ? { map: tapis, roughness: .95 } : { color: 0x57704a })));
  m.position.set(cx, -.2, cz); m.receiveShadow = true;
  o.groupe.add(m);

  const orange = o.mat(0xf0561d, .4), blanc = o.mat(0xf5f3ec, .4), rouge = o.mat(0xc8372d, .35), creme = o.mat(0xf5f3ec, .35), gomme = o.mat(0x1b1c1f, .9);
  const cone = new THREE.ConeGeometry(1.5, 5, 24), bague = new THREE.CylinderGeometry(.72, .98, .9, 24), socle = new THREE.BoxGeometry(4, .5, 4);
  const brique = new THREE.BoxGeometry(6.4, 2.9, 3.2), plot = new THREE.CylinderGeometry(.5, .5, .4, 14), pneu = new THREE.TorusGeometry(3.2, 1.5, 12, 28).rotateX(Math.PI / 2);
  const objet = ({ t, x, z, a }) => {
    if (t === 'cone') { poser(socle, orange, x, .25, z, a); poser(cone, orange, x, 3, z); poser(bague, blanc, x, 3.1, z); obstacles.push({ x, z, r: OBJETS.cone.r, h: 5, y: 0 }); }
    else if (t === 'pneus') { for (let k = 0; k < 3; k++) poser(pneu, gomme, x + (k % 2) * .3, 1.5 + k * 2.7, z); obstacles.push({ x, z, r: OBJETS.pneus.r, h: 8.4, y: 0 }); }
    else {
      const c = Math.cos(a), s = -Math.sin(a);
      for (let k = -2; k <= 2; k++) {
        const bx = x + c * k * 6.5, bz = z + s * k * 6.5, teinte = k % 2 ? creme : rouge;
        poser(brique, teinte, bx, 1.45, bz, a);
        for (const d of [-1.6, 1.6]) poser(plot, teinte, bx + c * d, 3.05, bz + s * d);
      }
      obstacles.push({ x, z, l: OBJETS.muret.l, p: OBJETS.muret.p, a, h: 3.3, y: 0 });
    }
  };
  if (perso) perso.objets.forEach(objet);
  else for (let i = 0; i < 28; i++) {
    const u = i / 28, p = courbe.getPointAt(u), t = courbe.getTangentAt(u), cote = i % 2 ? 1 : -1;
    const x = p.x - t.z * 36 * cote, z = p.z + t.x * 36 * cote;
    if (courbe.getSpacedPoints(200).some(q => Math.hypot(q.x - x, q.z - z) < 32)) continue;
    objet({ t: i % 4 < 2 ? 'cone' : 'muret', x, z, a: -Math.atan2(t.z, t.x) });
  }
  const d = courbe.getPointAt(0), tan = courbe.getTangentAt(0);
  return {
    ...o, courbe, depart: { x: d.x, z: d.z, cap: Math.atan2(tan.x, tan.z) }, ciel: 0xe4d8c4, brume: [260, 900], limite: 1100, soleil: [50, 110, -45],
    hauteur: (x, z) => (Math.abs(x - cx) < L / 2 && Math.abs(z - cz) < H / 2 ? 0 : -.4),
  };
}

/* ---------- Le garage : un plateau tournant devant l'établi ---------- */
function garage() {
  const o = atelier(), { mat, boite, rond } = o, alea = hasard(23);
  o.sol(toile(512, 512, g => {
    g.fillStyle = '#8d9192'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${alea() > .5 ? '255,255,255' : '20,24,28'},.05)`; const r = 1 + alea() * 5; g.fillRect(alea() * 512, alea() * 512, r, r); }
    g.fillStyle = '#777b7c'; g.fillRect(0, 0, 512, 2); g.fillRect(0, 0, 2, 512);
  }, [7, 7]), 0, 0, 560, 560, 0, .75);
  boite(mat(0x34495a, .95), 0, -78, 560, 170, 6, { libre: true });
  boite(mat(0xc79a63, .6), 0, -64, 200, 3, 24, { y: 20, libre: true });
  for (const x of [-92, 0, 92]) boite(mat(0x23262b, .5), x, -64, 4, 20, 20, { libre: true });
  // Casiers de briques triées par couleur
  const tons = [0xf2b81f, 0xd23b2e, 0x2463a8, 0xf3f0e6, 0x1f6b46, 0x15171a, 0x58b4e8, 0x8d949b];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) {
    const x = -88 + i * 16, y = 23 + r * 13, c = mat(tons[(i + r * 3) % 8], .45);
    boite(mat(0xe8e3d6, .8), x, -68, 14, 8, 12, { y, libre: true }); boite(c, x, -66, 12, 3.4, 11, { y: y + 6.4, libre: true });
    for (const u of [-3.5, 0, 3.5]) rond(c, x + u, -63, 1.1, 1, { y: y + 9.8, libre: true });
  }
  const bord = mat(0xf2b81f, .5);
  rond(mat(0x2b2f34, .6), 0, 0, 24, 1.2, { libre: true }); rond(bord, 0, 0, 25, .7, { libre: true });
  return { ...o, depart: { x: 0, z: 0, cap: .75 }, ciel: 0x34495a, brume: [600, 1500], limite: Infinity, soleil: [45, 95, 70], hauteur: () => 1.2 };
}

export const CARTES = {
  circuit: { nom: 'Circuit', texte: 'Le tapis de course', batir: () => circuit() },
  maison: { nom: 'Maison', texte: 'Salon, cuisine, chambre', batir: maison },
  vierge: { nom: 'Vierge', texte: 'Sol gradué, sans obstacle', batir: vierge },
};
/** `perso` : le circuit dessiné, pour un lieu qui n'est pas dans CARTES. */
export function batir(nom, perso) {
  const c = nom === 'garage' ? garage() : perso ? circuit(perso) : CARTES[nom].batir();
  return {
    hauteur: () => 0, vue: [21, 9], ...c, nom,
    liberer() {
      c.groupe.removeFromParent();
      c.groupe.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
    },
  };
}

/* ---------- Chocs ---------- */
const local = (o, x, z) => {                 // coordonnées dans le repère de la boîte
  const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), dx = x - o.x, dz = z - o.z;
  return [dx * c - dz * s, dx * s + dz * c, c, s];
};
/** De combien repousser un disque (x, z, r) hors des obstacles, ou null. */
export function repousser(obstacles, x, z, r) {
  let px = 0, pz = 0, touche = false;
  for (const o of obstacles) {
    if (o.y >= 7) continue;                   // la voiture passe dessous
    const X = x + px, Z = z + pz;
    if (o.r) {
      const dx = X - o.x, dz = Z - o.z, d = Math.hypot(dx, dz) || .001, m = r + o.r - d;
      if (m > 0) { px += dx / d * m; pz += dz / d * m; touche = true; }
      continue;
    }
    const [u, v, c, s] = local(o, X, Z), a = o.l / 2, b = o.p / 2;
    const qu = Math.min(a, Math.max(-a, u)), qv = Math.min(b, Math.max(-b, v));
    let nu = u - qu, nv = v - qv; const d = Math.hypot(nu, nv);
    if (d >= r) continue;
    if (d > 1e-6) { nu *= (r - d) / d; nv *= (r - d) / d; }
    else if (a - Math.abs(u) < b - Math.abs(v)) { nu = Math.sign(u || 1) * (a - Math.abs(u) + r); nv = 0; }
    else { nu = 0; nv = Math.sign(v || 1) * (b - Math.abs(v) + r); }
    px += nu * c + nv * s; pz += -nu * s + nv * c; touche = true;
  }
  return touche ? [px, pz] : null;
}
/** Part du segment (0 à 1) visible depuis (x0, z0) avant qu'un obstacle ne coupe la vue à la hauteur `y`. */
export function vueLibre(obstacles, x0, z0, x1, z1, y) {
  let t = 1;
  for (const o of obstacles) {
    if (o.h < y || o.y > y || o.r) continue;
    const [u0, v0] = local(o, x0, z0), [u1, v1] = local(o, x1, z1), a = o.l / 2 + 4, b = o.p / 2 + 4;
    let e = 0, s = 1;
    for (const [p, d, m] of [[u0, u1 - u0, a], [v0, v1 - v0, b]]) {
      if (Math.abs(d) < 1e-9) { if (Math.abs(p) > m) e = 2; continue; }
      const i = (-m - p) / d, j = (m - p) / d;
      e = Math.max(e, Math.min(i, j)); s = Math.min(s, Math.max(i, j));
    }
    if (e <= s && e < t) t = e;
  }
  return t;
}
