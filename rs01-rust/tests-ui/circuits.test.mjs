import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repousser, vueLibre } from '../ui/cartes.js';
import { LIMITE, circuitNeuf, copier, empreinte, lisser, nettoyerCircuits, tracerCourbe, viragesSerres } from '../ui/circuits.js';

const cercle = (r, n = 60) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)]);

test('un circuit abîmé est réparé ou ignoré', () => {
  const sain = [[0, 0], [100, 0], [100, 80]];
  const lus = nettoyerCircuits([null, { points: [[0, 0]] }, { id: '<img>', nom: '', points: [...sain, [9000, 80]], objets: [{ t: 'constructor' }, { t: 'cone', x: 1, z: NaN }] }]);
  assert.equal(lus.length, 1);
  assert.match(lus[0].id, /^[a-z0-9]+$/);
  assert.equal(lus[0].nom, 'Sans nom');
  assert.deepEqual(lus[0].points.at(-1), [LIMITE[0], 80]);
  assert.deepEqual(lus[0].objets, [{ t: 'cone', x: 1, z: 0, a: 0 }]);
  assert.deepEqual(nettoyerCircuits('x'), []);
});
test('deux circuits n\'ont jamais le même identifiant', () => {
  const c = circuitNeuf('a'), lus = nettoyerCircuits([c, c]);
  assert.notEqual(lus[0].id, lus[1].id);
  assert.notEqual(copier(c, 'b').id, c.id);
});
test('l\'empreinte change avec le tracé, pas avec le nom', () => {
  const c = circuitNeuf('a'), e = empreinte(c);
  assert.equal(empreinte({ ...c, nom: 'b' }), e);
  assert.notEqual(empreinte({ ...c, points: c.points.map(([x, z]) => [x + 1, z]) }), e);
  assert.notEqual(empreinte({ ...c, objets: [{ t: 'cone', x: 0, z: 0, a: 0 }] }), e);
});
test('un dessin à main levée devient une boucle, un gribouillis non', () => {
  const points = lisser(cercle(120, 90));
  assert.ok(points.length >= 6 && points.length <= 40);
  assert.ok(points.every(([x, z]) => Math.abs(Math.hypot(x, z) - 120) < 12));
  assert.equal(lisser(cercle(10)), null);
  assert.equal(lisser([[0, 0], [300, 0]]), null);
});
test('seuls les virages plus courts que le rayon sont signalés', () => {
  assert.deepEqual(viragesSerres(tracerCourbe(cercle(100, 12)), 60), []);
  assert.ok(viragesSerres(tracerCourbe(cercle(30, 8)), 60).length > 0);
});

const mur = { x: 0, z: 0, l: 40, p: 4, a: 0, h: 10, y: 0 }, cone = { x: 0, z: 50, r: 2, h: 5, y: 0 };
test('un obstacle repousse la voiture juste à son bord', () => {
  assert.equal(repousser([mur, cone], 0, 20, 4), null);
  const [px, pz] = repousser([mur], 5, 4, 4);
  assert.ok(Math.abs(px) < 1e-9 && Math.abs(4 + pz - 6) < 1e-9);
  assert.ok(Math.abs(50 + 3 + repousser([cone], 0, 53, 4)[1] - 56) < 1e-9);
});
test('un mur tourné repousse dans le bon sens', () => {
  const [px, pz] = repousser([{ ...mur, a: Math.PI / 2 }], 4, 5, 4);
  assert.ok(Math.abs(4 + px - 6) < 1e-9 && Math.abs(pz) < 1e-9);
});
test('on passe sous une table', () => assert.equal(repousser([{ ...mur, y: 40, h: 44 }], 0, 0, 4), null));
test('un mur entre la voiture et la caméra raccourcit la vue', () => {
  assert.equal(vueLibre([mur], 0, 30, 60, 30, 5), 1);
  const t = vueLibre([mur], 0, 30, 0, -30, 5);
  assert.ok(t > .3 && t < .5);
  assert.equal(vueLibre([mur], 0, 30, 0, -30, 20), 1);
});
