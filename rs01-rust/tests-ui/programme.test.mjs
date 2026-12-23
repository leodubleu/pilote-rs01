import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { reg } from '../ui/donnees.js';
import { angleMax, kmh, mesure, modele, rayon } from '../ui/mesures.js';
import { EXEMPLES, nettoyer, tracer, traduire } from '../ui/programme.js';

const ORIGINE = structuredClone(reg);
beforeEach(() => Object.assign(reg, structuredClone(ORIGINE)));
const bloc = (t, n, plus) => ({ t, n, ...(['avancer', 'reculer'].includes(t) && { u: 'cm', m: 1 }), ...plus });
const pres = (a, b, marge = 1e-6) => assert.ok(Math.abs(a - b) < marge, `${a} au lieu de ${b}`);

test('les vitesses viennent des mesures faites sur la voiture', () => {
  pres(mesure(4), 1.116); pres(kmh(7), 4.14);
  assert.equal(kmh(3), 0, 'les crans 1 à 3 ne font pas bouger la voiture');
  reg.mesures = {};
  assert.equal(mesure(5), null);
  assert.ok(kmh(4) > 0 && kmh(7) > kmh(4), 'sans mesure, on estime');
});
test('distance et durée sont inverses l\'une de l\'autre', () => {
  for (const cran of [4, 5, 6, 7]) for (const cm of [30, 120, 400]) pres(modele.distance(cran, modele.duree(cran, cm)), cm, .01);
  pres(modele.duree(5, 50.5), 1); pres(modele.duree(5, 122), 2);
});
test('le braquage se déduit de l\'écart mesuré', () => {
  pres(angleMax(1) * 180 / Math.PI, 23);
  reg.braquage.g = 62;
  pres(rayon(-1), 31); pres(rayon(1), 31, 1e-6);
  reg.braquage.tg = 4;
  assert.equal(modele.virage(-1, 90).s, 2);
});
test('avancer donne une étape, puis la roue libre', () => {
  const { etapes, ms } = traduire([bloc('avancer', 122)], modele);
  assert.equal(etapes.length, 1);
  assert.deepEqual([etapes[0].cran, etapes[0].volant, etapes[0].ds], [5, 0, 122]);
  pres(etapes[0].ms, 2000); pres(ms, etapes[0].ms + etapes[0].roue);
  assert.equal(traduire([bloc('reculer', 50)], modele).etapes[0].cran, -5);
});
test('les roues sont braquées avant de tourner', () => {
  const [braque, tourne] = traduire([bloc('droite', 90)], modele).etapes;
  assert.deepEqual([braque.cran, braque.volant, braque.ds], [0, 1, 0]);
  assert.deepEqual([tourne.cran, tourne.volant], [4, 1]);
});
test('un carré revient à son point de départ', () => {
  const carre = EXEMPLES.find(e => e.nom === 'Carré').blocs, { etapes } = traduire(carre, modele);
  const points = tracer(etapes, { x: 10, z: -20, cap: .4 }, rayon), [x, z] = points.at(-1);
  pres(x, 10, .5); pres(z, -20, .5);
});
test('les boucles se répètent et un programme sans fin est refusé', () => {
  const deux = traduire([bloc('repeter', 2, { blocs: [bloc('attendre', 1), bloc('attendre', 2)] })], modele);
  assert.equal(deux.ms, 6000);
  const infini = [bloc('repeter', 50, { blocs: [bloc('repeter', 50, { blocs: [bloc('attendre', 60)] })] })];
  assert.throws(() => traduire(infini, modele), RangeError);
  assert.deepEqual(traduire([bloc('repeter', 50, { blocs: [] })], modele).etapes, []);
});
test('un programme abîmé est nettoyé', () => {
  assert.deepEqual(nettoyer('x'), []);
  const [a, r] = nettoyer([{ t: 'constructor' }, { t: 'avancer', n: 1e9, u: 'km', m: 9 }, { t: 'repeter', n: 2.6, blocs: null }]);
  assert.deepEqual(a, { t: 'avancer', n: 1000, u: 'cm', m: 1 });
  assert.deepEqual(r, { t: 'repeter', n: 3, blocs: [] });
});
