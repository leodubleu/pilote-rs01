// Les carrosseries. Dessins originaux, un par grande famille de voitures de course.
const AXE_AR = 5, AXE_AV = 21, RA = 2.44, YA = 2.8;       // roues (tenons, plaques)

// Aile avec son passage de roue. `dessus` : contour supérieur, de l'avant vers l'arrière.
function aile(c, z0, z1, axe, dessus, x0, x1, mat, bas = 0) {
  c.profil(s => {
    const z = n => (n - 13) * .8, y = n => .75 + n * .32, r = RA * .8, dy = y(YA) - y(bas), dz = Math.sqrt(r * r - dy * dy), a = Math.asin(dy / r);
    s.moveTo(z(z0), y(bas)); s.lineTo(z(axe) - dz, y(bas));
    s.absarc(z(axe), y(YA), r, Math.PI + a, -a, true);
    s.lineTo(z(z1), y(bas));
    for (const [pz, py] of dessus) s.lineTo(z(pz), y(py));
    s.closePath();
  }, x0, x1, mat);
}
function chassis(c, l = 26, x = 4.4) {
  c.bloc(-x, x, .6, l - .6, -.6, .9, 'noir');
  c.bloc(-2.9, 2.9, 1, 17.5, .3, 5, 'noir'); c.bloc(-2.9, 2.9, 17.5, 24.4, .3, .9, 'noir');
  c.symetrie(d => { for (const a of [AXE_AR, AXE_AV]) d.cylindre(2.6, YA, a, .24, 1.2, 'gris', 'x'); });
}
// Vitrage effilé, montants, arceau, sièges et volant.
function habitacle(c, o) {
  const { av, tav, tar, ar, bas, haut, lb, lh, mont = 'noir', milieu } = o;
  const A = [lb, bas, av], B = [lh, haut, tav], C = [lh, haut, tar], D = [lb, bas, ar], m = ([x, y, z]) => [-x, y, z];
  c.quad(A, B, m(B), m(A), 'verre'); c.quad(m(D), m(C), C, D, 'verre');
  c.symetrie(d => {
    d.quad(A, D, C, B, 'verre');
    d.barre(A, B, .22, mont); d.barre(D, C, .24, mont); d.barre(B, C, .2, mont); d.barre(A, D, .16, mont);
    if (milieu) d.barre([lb, bas, milieu], [lh, haut, milieu - .3], .24, mont);
    d.barre([lh - .5, bas, tar + .6], [lh - .5, haut - .4, tar + .6], .12, 'clair', true);
    d.barre([lh - .5, haut - .4, tar + .6], [lh - .4, bas, tar + 5], .1, 'clair', true);
    d.profil([[tar + 1, bas - 1], [tar + 3.4, bas - 1], [tar + 3.2, bas], [tar + 1.8, bas + .3], [tar + 1.5, haut - 1.2], [tar + 1, haut - 1.2]], .4, 2, 'c3');
  });
  c.barre([-lh + .5, haut - .5, tar + .6], [lh - .5, haut - .5, tar + .6], .12, 'clair', true);
  c.barre([.9, bas + .4, av - 2.2], [1.7, bas + .8, av - 2.2], .5, 'noir', true);
  c.barre([-lh, haut, tav], [lh, haut, tav], .2, mont); c.barre([-lh, haut, tar], [lh, haut, tar], .2, mont);
}
function retros(c, x, y, z, mat) {
  c.symetrie(d => { d.barre([x - .9, y - .6, z], [x, y, z], .16, 'noir'); d.profil([[z - .35, y - .5], [z + .35, y - .3], [z + .25, y + .8], [z - .35, y + .9]], x - .3, x + .8, mat); });
}
function aileron(c, { z, y, l, corde = 2.4, mat = 'noir', bouts = 'c1', pieds, piedZ = z + 1, piedY }) {
  c.rang([[z, y], [z + corde, y - .5], [z + corde, y], [z + corde * .6, y + .55], [z, y + .75]], -l, l, mat, l > 4 ? 2 : 1.5);
  c.symetrie(d => {
    d.profil([[z - .3, y - 2], [z + corde + .2, y - 1.8], [z + corde + .2, y + .7], [z + .4, y + 1.9], [z - .3, y + 1.9]], l, l + .35, bouts, .02);
    d.profil([[piedZ - .5, piedY], [piedZ + .9, piedY], [piedZ + .5, y - .1], [piedZ - .8, y + .1]], pieds, pieds + .4, 'noir', .02);
  });
}
function diffuseur(c, z = .2, n = 5) {
  c.profil([[z, .4], [z + 2.6, -.6], [z + 2.6, -.2], [z, .8]], -3, 3, 'noir');
  for (let i = 0; i < n; i++) { const x = -2.6 + i * 5.2 / (n - 1); c.profil([[z - .3, -.7], [z + 2, -.9], [z + 2, .1], [z - .3, 1.3]], x - .1, x + .1, 'noir', .01); }
}

export const CARROSSERIES = {
  gt: {
    nom: 'GT endurance', roue: { forme: 'double', jante: 'gris', moyeu: 'c1' }, numero: [5.03, 4.2, 12.2, .74],
    batir(c) {
      chassis(c);
      c.rang([[25.2, -.8], [27, -.8], [27, -.3], [25.2, 0]], -5.2, 5.2, 'noir', 2.6);
      c.symetrie(d => {
        aile(d, 17.6, 26.3, AXE_AV, [[26.4, 2.2], [25.6, 4.4], [24, 6.9], [22.4, 8.4], [20.6, 8.9], [18.6, 8.2], [17.6, 7]], 3, 5.2, 'c1', .2);
        aile(d, 0, 8.4, AXE_AR, [[8.4, 7.2], [7.6, 9.2], [5.6, 10.6], [3.4, 10.8], [1.2, 10.3], [0, 9.4]], 3, 5.35, 'c1', .4);
        // Flanc : bas de caisse, porte en deux briques, prise d'air
        d.profil([[8.4, -.5], [17.6, -.5], [17.6, .5], [8.4, .9]], 3.4, 5.3, 'noir');
        d.rang([[12.4, .9], [17.6, .5], [17.6, 3.6], [12.4, 3.8]], 3, 4.95, 'c1');
        d.rang([[13.4, 3.8], [17.6, 3.6], [17.6, 7], [13.4, 7.2]], 3, 4.8, 'c1');
        d.rang([[8.4, .9], [12.4, .9], [12.4, 3.8], [10.8, 3.8], [8.4, 2.4]], 3, 4.95, 'c1');
        d.bloc(3, 4.1, 8.4, 13.4, 2.2, 5, 'noir');
        d.profil([[8.4, 6], [13.4, 6.2], [13.4, 7.2], [8.4, 7.3]], 3, 4.95, 'c1');
        for (const z of [9.4, 10.5, 11.6]) d.profil([[z, 2.6], [z + .25, 2.6], [z + .8, 6.1], [z + .55, 6.1]], 4, 4.5, 'gris', .01);
        // Optiques et ouïes
        d.profil([[24.15, 6.2], [25.4, 4.3], [25.75, 4.6], [24.45, 6.95]], 3.3, 4.95, 'phare', .03);
        d.profil([[24.6, 6], [25, 5.4], [25.25, 5.6], [24.85, 6.3]], 3.2, 5.05, 'noir', .01);
        d.profil([[24.9, 1], [26.45, 1], [26.4, 2.3], [24.9, 2.3]], 3.3, 4.9, 'noir');
        for (let i = 0; i < 4; i++) d.bloc(3.5, 4.8, 19.4 + i * .62, 19.75 + i * .62, 8.35 + i * .1, .5, 'noir', .01);
        d.tenons(3, 5, 1, 7, 10.2, 'c1');
        d.bloc(3.2, 5.1, -.12, .2, 7.4, .95, 'feu', .02); d.bloc(3.2, 5.1, -.1, .3, 5.2, 1.7, 'noir', .02);
        d.cylindre(3.7, 6.05, -.1, .2, .1, 'orange', 'z');
        d.cylindre(1.5, 2.2, -.2, .3, .7, 'metal', 'z'); d.cylindre(1.5, 2.2, -.3, .22, .55, 'noir', 'z');
      });
      // Capot plongeant avec extracteurs, nez, calandre
      c.rang([[18.6, 4], [24.2, 3.6], [26.6, 1.8], [26.5, 3], [25.2, 4.6], [22.4, 6.2], [18.6, 7.4]], -3, 3, 'c1');
      c.bloc(-2.9, 2.9, 25.4, 26.7, .2, 1.5, 'noir');
      for (const x of [-2, -.7, .6]) c.bloc(x, x + 1.4, 26.6, 26.8, .5, .3, 'gris', .01);
      c.profil([[20.2, 6.75], [23, 5.75], [23, 6.1], [20.2, 7.2]], -1.6, -.2, 'noir'); c.profil([[20.2, 6.75], [23, 5.75], [23, 6.1], [20.2, 7.2]], .2, 1.6, 'noir');
      c.cylindre(0, 7.15, 19.4, .2, .12, 'metal');
      habitacle(c, { av: 18.8, tav: 14.6, tar: 11, ar: 5.6, bas: 7.1, haut: 13, lb: 3.15, lh: 2.35 });
      c.brique(-2.4, 2.4, 11, 14.4, 13, 1, 'c1');
      c.profil([[10.8, 14], [13.6, 14], [13.4, 15], [12.6, 15.7], [10.8, 15.6]], -.75, .75, 'c2'); c.bloc(-.5, .5, 13.2, 13.65, 14.2, .8, 'noir', .01);
      // Arête dorsale, capot moteur ajouré
      c.profil([[2.2, 9.3], [10.8, 13.4], [10.8, 15.4], [9, 14.6], [2.2, 10.4]], -.2, .2, 'c2', .02);
      c.symetrie(d => { d.grille(.5, 2.8, 1.4, 5.4, 8.6); });
      c.bloc(-3, 3, .3, 5.6, 5, 3.6, 'noir'); c.bloc(-3, 3, .1, .5, 7.4, .8, 'feu', .02);
      c.bloc(-3, 3, .1, .6, 3.4, 3.4, 'noir');
      retros(c, 4, 9.3, 17, 'c2');
      aileron(c, { z: -.6, y: 15, l: 5, corde: 2.8, bouts: 'c1', pieds: 1.7, piedZ: 1.6, piedY: 9 });
      diffuseur(c);
      c.barre([.8, 7.6, 18.9], [1.9, 9.6, 17.3], .1, 'noir', true);
    },
  },

  rallye: {
    nom: 'Rallye compacte', roue: { forme: 'multi', jante: 'clair', moyeu: 'noir' }, numero: [4.85, 5, 13.4, .8],
    batir(c) {
      chassis(c, 25);
      c.bloc(-4.9, 4.9, 24, 25.6, -.6, .8, 'noir');
      c.symetrie(d => {
        aile(d, 17.4, 25, AXE_AV, [[25.1, 3], [25, 6.6], [24.2, 8.4], [22, 9.4], [18.4, 9.6], [17.4, 8.6]], 3, 5.1, 'c1', .2);
        aile(d, 1, 8.6, AXE_AR, [[8.6, 8.8], [7.4, 9.8], [3, 10], [1.2, 9.4], [1, 4]], 3, 5.1, 'c1', .2);
        d.rang([[8.6, .1], [17.4, .1], [17.4, 1.6], [8.6, 1.6]], 3, 4.95, 'c2');
        d.rang([[13.1, 1.6], [17.4, 1.6], [17.4, 8.6], [13.1, 8.6]], 3, 4.75, 'c1');
        d.rang([[8.6, 1.6], [13, 1.6], [13, 8.6], [8.6, 8.8]], 3, 4.7, 'c1');
        d.profil([[8.6, 5.4], [17.4, 4.2], [17.4, 5.7], [8.6, 7.2]], 4.68, 4.84, 'c2', .01);
        d.bloc(4.7, 4.95, 13.5, 14.5, 7.3, .4, 'noir', .02);
        // Optiques en amande et antibrouillards
        d.profil([[24.1, 5.4], [25.2, 5], [25.12, 6.6], [24.3, 8]], 3, 4.85, 'phare', .03);
        d.cylindre(3.9, 2.1, 25.1, .42, .3, 'noir', 'z'); d.cylindre(3.9, 2.1, 25.25, .32, .2, 'phare', 'z');
        d.bloc(3.4, 4.95, .85, 1.15, 5.4, 3.4, 'feu', .02); d.bloc(3.5, 4.8, .8, 1, 6.7, .7, 'orange', .02);
        // Bavettes
        d.bloc(3.4, 5, 2.1, 2.3, -1.2, 2.2, 'c2', .01); d.bloc(3.4, 5, 18, 18.2, -1.2, 2, 'c2', .01);
        d.tenons(3, 5, 18.6, 22.6, 9.35, 'c1');
      });
      // Face avant : calandre, plaque, crochet
      c.rang([[23.6, .2], [25.4, .4], [25.5, 3.4], [25.1, 5.6], [23.6, 5.6]], -3, 3, 'c1');
      c.bloc(-2.4, 2.4, 25.2, 25.62, .9, 1.9, 'noir'); for (const y of [1.2, 1.8, 2.4]) c.bloc(-2.2, 2.2, 25.55, 25.7, y, .22, 'gris', .01);
      c.bloc(-2.6, 2.6, 24.9, 25.3, 4, 1.1, 'noir');
      c.cylindre(-2.5, 1, 25.7, .14, .16, 'c3', 'z');
      c.rang([[18.2, 5.6], [25, 5.6], [24.8, 7], [22.6, 8.8], [18.2, 9.7]], -3, 3, 'c1');
      c.profil([[20, 9.1], [22.2, 8.75], [22, 9.5], [21, 10], [20, 10]], -1, 1, 'c2'); c.bloc(-.8, .8, 21.95, 22.2, 8.9, .5, 'noir', .01);
      // Rampe de phares
      c.bloc(-2.6, 2.6, 24.1, 24.6, 7.7, .5, 'noir');
      for (const x of [-1.95, -.65, .65, 1.95]) { c.cylindre(x, 9.4, 24.5, .5, .5, 'noir', 'z', 20); c.cylindre(x, 9.4, 24.86, .42, .1, 'phare', 'z', 20); }
      habitacle(c, { av: 18.4, tav: 14.8, tar: 5.2, ar: 1.9, bas: 9.2, haut: 16.6, lb: 3.6, lh: 3, mont: 'c1', milieu: 10.2 });
      c.brique(-3.1, 3.1, 5, 14.9, 16.6, 1, 'c1');
      c.profil([[10, 17.6], [12.6, 17.6], [12.4, 19.3], [11.6, 19.6], [10, 18]], -1, 1, 'noir');
      c.barre([-2, 17.6, 6], [-2, 24, 5.4], .07, 'noir', true);
      // Becquet, hayon, pare-chocs
      c.rang([[1.4, 17.2], [5, 17], [5, 17.6], [1.4, 18.4]], -3.6, 3.6, 'c2', 2.4);
      c.symetrie(d => d.profil([[1.2, 15.6], [4.4, 16.6], [4.6, 18.1], [1.2, 18.7]], 3.6, 3.9, 'c2', .02));
      c.rang([[1, 1], [2.4, 1], [2.4, 9.2], [1.6, 9.3], [1, 8.8]], -3, 3, 'c1');
      c.bloc(-3, 3, .75, 1.6, .2, 2.2, 'noir'); c.bloc(-1.3, 1.3, .8, 1.02, 5.2, 1.3, 'clair', .02);
      c.cylindre(2.2, .9, .7, .26, .6, 'metal', 'z');
      retros(c, 4.2, 11, 17, 'c2');
    },
  },

  tourisme: {
    nom: 'Coupé de tourisme', roue: { forme: 'cinq', jante: 'clair', moyeu: 'c2' }, numero: [4.88, 4.5, 15, .8],
    batir(c) {
      chassis(c);
      c.rang([[25, -.8], [27, -.8], [27, -.4], [25, 0]], -5.3, 5.3, 'noir', 2.65);
      c.symetrie(d => {
        aile(d, 17.2, 26, AXE_AV, [[26.2, 1.4], [26, 4.6], [25.4, 6.4], [23, 8.2], [18.8, 8.8], [17.2, 7.4]], 3, 5.3, 'c1', -.2);
        aile(d, .2, 9, AXE_AR, [[9, 7.2], [8, 9], [6, 9.6], [2, 9.6], [.4, 9], [.2, 4]], 3, 5.4, 'c1', -.2);
        d.rang([[9, -.4], [17.2, -.4], [17.2, 1.2], [9, 1.2]], 3, 5.25, 'c2');
        d.rang([[9, 1.2], [17.2, 1.2], [17.2, 7.8], [9, 8]], 3, 4.85, 'c1', 1.85);
        d.profil([[12.98, 1.4], [13.1, 1.4], [13.1, 7.7], [12.98, 7.7]], 4.8, 4.87, 'noir', .005);
        d.bloc(4.8, 5, 10.2, 11.2, 6.3, .4, 'noir', .02);
        d.cylindre(5.15, .2, 11.4, .24, .9, 'metal', 'x'); d.cylindre(5.15, .2, 12.2, .24, .9, 'metal', 'x');
        for (let i = 0; i < 3; i++) d.profil([[17.6 + i * .5, 5], [17.8 + i * .5, 5], [18.2 + i * .5, 7.4], [18 + i * .5, 7.4]], 5.25, 5.36, 'noir', .005);
        // Double optique
        d.profil([[24.6, 4.2], [26.1, 3.9], [25.95, 5], [25, 6.4], [24.6, 6.4]], 2.7, 4.9, 'noir', .03);
        d.cylindre(3.3, 4.75, 25.95, .3, .3, 'phare', 'z', 18); d.cylindre(4.3, 4.75, 25.95, .3, .3, 'phare', 'z', 18);
        d.bloc(3.3, 5, 25.9, 26.3, .5, 1.9, 'noir');
        d.bloc(2.2, 5.1, .02, .35, 6.4, 1.5, 'feu', .02);
        d.tenons(3, 5, 19, 23, 8.35, 'c1'); d.tenons(3, 5, 2, 6, 9.2, 'c1');
      });
      c.rang([[24, 0], [26.2, 0], [26.3, 2.8], [26, 4.8], [24, 4.8]], -3, 3, 'c1');
      c.bloc(-2.4, 2.4, 26, 26.45, .3, 2, 'noir'); for (let i = 0; i < 5; i++) c.bloc(-2.2 + i * .95, -1.6 + i * .95, 26.4, 26.55, .6, 1.4, 'gris', .01);
      c.bloc(-2.2, 2.2, 25.8, 26.2, 3.5, .8, 'noir');
      c.rang([[18.4, 4.8], [25.8, 4.8], [25, 6.4], [22.6, 7.7], [18.4, 8.9]], -3, 3, 'c1');
      c.symetrie(d => { d.profil([[20, 8.1], [22.4, 7.4], [22.4, 7.9], [20, 8.8]], .7, 2.4, 'noir'); d.cylindre(2.4, 6.9, 24.2, .14, .14, 'metal'); });
      c.bloc(-.5, .5, 18.4, 18.8, 8.8, .3, 'noir', .01);
      habitacle(c, { av: 18, tav: 13.6, tar: 8.6, ar: 4, bas: 8.2, haut: 14.6, lb: 3.5, lh: 2.7, mont: 'c1', milieu: 10.4 });
      c.brique(-2.8, 2.8, 8.4, 13.7, 14.6, 1, 'c1');
      c.barre([1.6, 15.6, 9], [1.6, 20, 8.4], .07, 'noir', true);
      c.rang([[.2, 5], [4.2, 5], [4.2, 8.6], [.6, 9.2], [.2, 8.6]], -3, 3, 'c1');
      c.bloc(-2.2, 2.2, .05, .4, 6.4, 1.5, 'c2', .02);
      c.bloc(-3, 3, .1, 1, 1.4, 3.6, 'c1'); c.bloc(-1.3, 1.3, 0, .2, 3, 1.3, 'clair', .02);
      retros(c, 4.1, 10.2, 16.4, 'c2');
      aileron(c, { z: -.8, y: 15.4, l: 4.9, corde: 2.6, mat: 'c2', bouts: 'c1', pieds: 2.2, piedZ: 1.8, piedY: 8.8 });
      diffuseur(c, .1, 7);
    },
  },

  muscle: {
    nom: 'Muscle car', roue: { forme: 'cinq', jante: 'metal', moyeu: 'metal' }, numero: [4.86, 4.4, 12.6, .74],
    batir(c) {
      chassis(c);
      c.symetrie(d => {
        aile(d, 17.4, 26, AXE_AV, [[26, 7.4], [25.4, 8.3], [19, 8.9], [17.4, 8.9]], 3, 5, 'c1', .4);
        aile(d, 0, 8.8, AXE_AR, [[8.8, 8.7], [7.4, 9.6], [4, 9.8], [.6, 9.2], [0, 8.4]], 3, 5.05, 'c1', .4);
        d.rang([[8.8, .2], [17.4, .2], [17.4, 1.3], [8.8, 1.3]], 3, 4.95, 'metal');
        d.rang([[8.8, 1.3], [17.4, 1.3], [17.4, 8.9], [8.8, 8.7]], 3, 4.78, 'c1', 1.78);
        d.profil([[13.98, 1.5], [14.1, 1.5], [14.1, 8.7], [13.98, 8.7]], 4.74, 4.8, 'noir', .005);
        d.profil([[9, 3], [10.6, 3.4], [10.6, 6.4], [9, 7]], 4.7, 4.92, 'noir', .02);
        d.bloc(4.74, 4.96, 9.8 + 1.4, 12.2, 7, .4, 'metal', .02);
        // Phares ronds enfoncés
        d.cylindre(4, 5.2, 25.95, .66, .4, 'metal', 'z', 24); d.cylindre(4, 5.2, 26.15, .54, .14, 'phare', 'z', 24);
        d.cylindre(4.1, 2.3, 26, .22, .3, 'orange', 'z');
        for (const x of [2.5, 3.2, 3.9]) d.profil([[-.12, 4.8], [.2, 4.8], [.2, 7.2], [-.12, 7.2]], x, x + .5, 'feu', .02);
        d.cylindre(3, .1, -.1, .26, .8, 'metal', 'z');
        d.tenons(3, 5, 19, 25, 8.55, 'c1');
      });
      // Pare-chocs chromés, calandre large
      c.symetrie(d => { d.bloc(0, 4.9, 25.9, 26.5, 2.9, .8, 'metal'); d.bloc(0, 4.9, -.5, .1, 2.9, .9, 'metal'); });
      c.bloc(-3, 3, 24.6, 26.05, .4, 2.6, 'c1'); c.bloc(-3.05, 3.05, 25, 25.9, 3.7, 3.4, 'noir');
      for (const y of [4.2, 4.95, 5.7, 6.45]) c.bloc(-2.95, 2.95, 25.85, 26, y, .22, 'metal', .01);
      c.bloc(-3, 3, 24.8, 26, 7, .9, 'c1');
      c.rang([[17.6, 6], [25.6, 6], [25.4, 8.3], [17.6, 9]], -3, 3, 'c1');
      c.profil([[17.8, 9], [24.8, 8.4], [24.4, 9.2], [18, 9.9]], -1.7, -.5, 'c2'); c.profil([[17.8, 9], [24.8, 8.4], [24.4, 9.2], [18, 9.9]], .5, 1.7, 'c2');
      c.profil([[18.4, 9], [22.6, 8.7], [22.8, 10.3], [18.8, 10.2]], -.5, .5, 'noir');
      habitacle(c, { av: 17, tav: 13.8, tar: 9, ar: 3.8, bas: 8.8, haut: 14.8, lb: 3.5, lh: 2.8, mont: 'c1', milieu: 9.6 });
      c.brique(-2.9, 2.9, 8.8, 13.9, 14.8, 1, 'c1');
      c.symetrie(d => d.profil([[4.4, 9], [9, 9], [8.8, 14.4], [8.2, 14.4]], 2.9, 3.4, 'c1'));
      c.rang([[0, 4.4], [4, 4.4], [4, 9.2], [.8, 9.4], [0, 8.6]], -3, 3, 'c1');
      c.rang([[-.3, 9.2], [2, 9.2], [.6, 10.4], [-.3, 10.9]], -4.6, 4.6, 'c2', 2.3);
      c.bloc(-2.4, 2.4, -.1, .3, 4.6, 2.8, 'noir', .02); c.cylindre(0, 6, -.15, .4, .15, 'metal', 'z', 24);
      c.bloc(-3, 3, .1, 1.4, .4, 2.6, 'c1');
      retros(c, 4, 10.4, 15.6, 'metal');
    },
  },

  prototype: {
    nom: 'Prototype', roue: { forme: 'pleine', jante: 'c2', moyeu: 'noir' }, numero: [5.24, 4, 11.4, .74],
    batir(c) {
      chassis(c, 26, 5);
      c.rang([[25, -.8], [27.2, -.8], [27.2, -.4], [25, .1]], -5.3, 5.3, 'noir', 2.65);
      c.symetrie(d => {
        aile(d, 16.6, 26, AXE_AV, [[26.6, .9], [26, 3.4], [24.6, 6.6], [22.8, 8.6], [20.8, 9.2], [18.6, 8.2], [16.6, 4.6]], 2.9, 5.3, 'c1', 0);
        aile(d, -.2, 9.4, AXE_AR, [[9.4, 5], [8, 8.2], [6, 9.6], [3, 9.6], [.6, 8.6], [-.2, 7.4]], 2.9, 5.3, 'c1', 0);
        d.rang([[9.4, -.3], [16.6, -.3], [16.6, 2.6], [13, 4.4], [9.4, 5]], 3, 5.25, 'c1', 2.25);
        d.profil([[9.4, 4.4], [15.4, 3.6], [14, 5.6], [9.4, 6.6]], 2.6, 3.8, 'noir');
        d.profil([[9.4, .3], [16.6, .3], [16.6, 1], [9.4, 1.4]], 5.2, 5.32, 'c2', .01);
        // Phares verticaux, extracteurs d'ailes
        for (const x of [3.3, 4.1]) d.profil([[24.7, 5.8], [25.9, 3.1], [26.25, 3.3], [25, 6.5]], x, x + .55, 'phare', .02);
        for (let i = 0; i < 5; i++) d.bloc(3.3, 4.9, 19.4 + i * .55, 19.7 + i * .55, 8.35 + i * .1, .5, 'noir', .01);
        d.bloc(3.1, 5.1, -.36, -.1, 4.4, 2.6, 'feu', .02);
        d.tenons(3, 5, 2, 7, 9.05, 'c1');
        d.profil([[-.2, 8.6], [1.2, 8.6], [1.2, 13.6], [-.8, 13.6]], 4.9, 5.25, 'c2', .02);
      });
      // Nez bas entre les ailes
      c.rang([[17, 1], [26.6, .2], [26.7, 1.1], [24.6, 2.4], [20, 4.4], [17, 6.6]], -2.9, 2.9, 'c1', 1.93);
      c.profil([[18, 5.9], [25, 2.2], [25, 2.45], [18, 6.3]], -.7, .7, 'c2', .02);
      // Bulle étroite
      habitacle(c, { av: 18.4, tav: 14, tar: 11, ar: 5, bas: 6, haut: 11.9, lb: 2.6, lh: 1.7 });
      c.brique(-1.7, 1.7, 11, 13.8, 11.9, .8, 'c1');
      c.profil([[8.6, 11.6], [12, 12.7], [11.8, 14.4], [11, 14.8], [8.6, 14]], -.7, .7, 'c1'); c.bloc(-.5, .5, 11.7, 12.05, 12.9, 1.2, 'noir', .01);
      c.profil([[-.4, 7.6], [10, 9], [10, 14.2], [8, 14.3], [.6, 12.6], [-.4, 12.4]], -.17, .17, 'c2', .02);
      c.symetrie(d => { d.profil([[.2, 4], [9, 4], [9, 8.6], [5, 8.2], [.2, 7]], .2, 2.9, 'c1'); d.grille(.6, 2.5, 5.4, 8.6, 8.2); d.cylindre(1.6, 3.2, -.1, .3, .6, 'metal', 'z'); });
      c.rang([[-1.4, 13.4], [1.4, 13], [1.4, 13.4], [.4, 14], [-1.4, 14.2]], -5.25, 5.25, 'noir', 2.1);
      c.bloc(-2.9, 2.9, 0, .6, 1.2, 3.4, 'noir'); c.bloc(-2.9, 2.9, -.05, .1, 5, .6, 'feu', .02);
      retros(c, 3.5, 8.6, 16.6, 'c2'); diffuseur(c, -.4, 7);
    },
  },
};

export const PALETTES = {
  jaune: { nom: 'Jaune et noir', c: [0xffc400, 0x17181a, 0xb3261e] },
  rouge: { nom: 'Rouge et blanc', c: [0xc4161c, 0xf4f2ec, 0x17181a] },
  bleu: { nom: 'Bleu et orange', c: [0x1560b8, 0xff7a10, 0xf4f2ec] },
  blanc: { nom: 'Blanc et vert', c: [0xf4f2ec, 0x127a43, 0x17181a] },
  vert: { nom: 'Vert foncé et crème', c: [0x0f4a30, 0xe8dcb8, 0x8a4b22] },
  noir: { nom: 'Noir et or', c: [0x1b1c1f, 0xc79a3a, 0xb3261e] },
  azur: { nom: 'Azur et marine', c: [0x3fb2e3, 0x1b2f5c, 0xf4f2ec] },
  gris: { nom: 'Gris et rouge', c: [0x8f959b, 0xc4161c, 0x17181a] },
};
