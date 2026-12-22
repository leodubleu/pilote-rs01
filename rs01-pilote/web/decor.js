// Un tapis de circuit posé sur le parquet du salon, à l'échelle de la voiture (cm).
import * as THREE from 'three';

const L = 520, H = 340;                       // tapis
const PISTE = [[-190, -60], [-150, -115], [-40, -120], [30, -80], [110, -118], [200, -85], [205, 10], [140, 50], [170, 105], [90, 125], [10, 70], [-70, 60], [-110, 120], [-195, 95]];

function toile(l, h, dessin) {
  const c = document.createElement('canvas'); c.width = l; c.height = h;
  dessin(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

export function creerDecor(scene) {
  const courbe = new THREE.CatmullRomCurve3(PISTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');

  // Parquet
  const parquet = toile(1024, 1024, g => {
    const tons = ['#c9a878', '#c2a070', '#d0b083', '#bd9a69', '#cbab7d'];
    let n = 7;
    const alea = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let r = 0; r < 8; r++) for (let k = -1; k < 3; k++) {
      const x = k * 512 + (r % 2) * 256 + (r % 3) * 60, y = r * 128;
      g.fillStyle = tons[Math.floor(alea() * 5)]; g.fillRect(x, y, 512, 128);
      g.strokeStyle = 'rgba(90,60,25,.10)'; g.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) { const v = y + alea() * 128; g.beginPath(); g.moveTo(x, v); g.bezierCurveTo(x + 170, v + 8 * alea(), x + 340, v - 8 * alea(), x + 512, v); g.stroke(); }
      g.fillStyle = 'rgba(70,45,20,.45)'; g.fillRect(x, y, 512, 2); g.fillRect(x, y, 2, 128);
    }
  });
  parquet.wrapS = parquet.wrapT = THREE.RepeatWrapping;
  const TAILLE = 3000; parquet.repeat.set(TAILLE / 110, TAILLE / 110);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(TAILLE, TAILLE), new THREE.MeshStandardMaterial({ map: parquet, roughness: .62 }));
  sol.rotation.x = -Math.PI / 2; sol.position.y = -.4; sol.receiveShadow = true;
  scene.add(sol);

  // Tapis
  const E = 4;                                 // pixels par cm
  const tapis = toile(L * E, H * E, g => {
    g.scale(E, E);
    g.fillStyle = '#7f9c6c'; g.fillRect(0, 0, L, H);
    g.fillStyle = '#87a474';
    for (let x = 0; x < L; x += 40) g.fillRect(x, 0, 20, H);
    g.translate(L / 2, H / 2);
    const pts = courbe.getSpacedPoints(400);
    const trait = (w, c, tirets = []) => {
      g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z)); g.closePath();
      g.lineWidth = w; g.strokeStyle = c; g.setLineDash(tirets); g.lineJoin = 'round'; g.stroke();
    };
    trait(58, '#f3f0e6'); trait(58, '#c8372d', [9, 9]); trait(52, '#f3f0e6'); trait(50, '#4a4d52');
    trait(.9, '#e9e6da', [9, 11]);
    // Ligne de départ
    const p = courbe.getPointAt(0), t = courbe.getTangentAt(0);
    g.setLineDash([]); g.translate(p.x, p.z); g.rotate(Math.atan2(t.z, t.x));
    for (let i = 0; i < 2; i++) for (let j = 0; j < 10; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#1a1b1d'; g.fillRect(16 + i * 5, -25 + j * 5, 5, 5); }
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry(L, .4, H), [0, 0, 1, 0, 0, 0].map(h => new THREE.MeshStandardMaterial(h ? { map: tapis, roughness: .95 } : { color: 0x57704a })));
  m.position.y = -.2; m.receiveShadow = true;
  scene.add(m);

  // Cônes et murets de briques
  const orange = new THREE.MeshStandardMaterial({ color: 0xf0561d, roughness: .4 });
  const blanc = new THREE.MeshStandardMaterial({ color: 0xf5f3ec, roughness: .4 });
  const couleurs = [0xc8372d, 0xf5f3ec, 0x2463a8].map(color => new THREE.MeshStandardMaterial({ color, roughness: .35 }));
  const ajouter = (geo, mat, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; scene.add(o); };
  const cone = new THREE.ConeGeometry(1.5, 5, 24), bague = new THREE.CylinderGeometry(.72, .98, .9, 24), socle = new THREE.BoxGeometry(4, .5, 4);
  const brique = new THREE.BoxGeometry(6.4, 2.9, 3.2), plot = new THREE.CylinderGeometry(.5, .5, .4, 14);
  for (let i = 0; i < 28; i++) {
    const u = i / 28, p = courbe.getPointAt(u), t = courbe.getTangentAt(u), cote = i % 2 ? 1 : -1;
    const x = p.x - t.z * 36 * cote, z = p.z + t.x * 36 * cote, a = -Math.atan2(t.z, t.x);
    if (courbe.getSpacedPoints(200).some(q => Math.hypot(q.x - x, q.z - z) < 32)) continue;
    if (i % 4 < 2) { ajouter(socle, orange, x, .25, z, a); ajouter(cone, orange, x, 3, z); ajouter(bague, blanc, x, 3.1, z); }
    else for (let k = -2; k <= 2; k++) {
      const bx = x + t.x * k * 6.5, bz = z + t.z * k * 6.5;
      ajouter(brique, couleurs[(k + 2) % 2], bx, 1.45, bz, a);
      for (const d of [-1.6, 1.6]) ajouter(plot, couleurs[(k + 2) % 2], bx + t.x * d, 3.05, bz + t.z * d);
    }
  }

  const depart = courbe.getPointAt(0), tan = courbe.getTangentAt(0);
  return { depart: { x: depart.x, z: depart.z, cap: Math.atan2(tan.x, tan.z) } };
}
