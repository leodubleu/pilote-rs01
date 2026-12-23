import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creerChrono, ecart, formater, lireTrace, nettoyerRecords } from '../ui/chrono.js';
import { PISTE, tracerCourbe } from '../ui/circuits.js';

const courbe = tracerCourbe(PISTE), long = courbe.getLength();
const surLaRoute = cote => s => {
  const u = ((s / long) % 1 + 1) % 1, p = courbe.getPointAt(u), t = courbe.getTangentAt(u);
  return [p.x - t.z * cote, p.z + t.x * cote];
};
/** Fait rouler une voiture imaginaire et rend ce que le chrono annonce. */
function rouler(vitesse, tours, ou = surLaRoute(12), dt = 1 / 60) {
  const chrono = creerChrono(courbe), dits = [];
  for (let s = 0; Math.abs(s) < long * tours + 40; s += vitesse * dt) { const e = chrono.avancer(...ou(s), 0, dt); if (e) dits.push(e); }
  return dits;
}

test('un tour dure la longueur divisée par la vitesse', () => {
  const [depart, un, deux] = rouler(70, 2.1), attendu = long / 70 * 1000;
  assert.equal(depart, 'depart');
  assert.ok(Math.abs(un.ms - attendu) <= 2 && Math.abs(deux.ms - attendu) <= 2);
});
test('le temps ne dépend pas du nombre d\'images par seconde', () => {
  assert.ok(Math.abs(rouler(70, 1.1)[1].ms - rouler(70, 1.1, undefined, 1 / 20)[1].ms) <= 2);
});
test('rouler à l\'envers ne compte pas', () => assert.deepEqual(rouler(-70, 2.1), []));
test('couper à travers le circuit ne compte pas', () => {
  const p = courbe.getPointAt(0), cercle = s => { const a = 2 * Math.PI * s / long; return [p.x * (.6 + .4 * Math.cos(a)), p.z + 40 * Math.sin(a)]; };
  assert.equal(rouler(70, 3, cercle).filter(e => e !== 'depart').length, 0);
});
test('passer et repasser la ligne ne fait pas un tour', () => {
  assert.equal(rouler(70, 6, s => surLaRoute(0)(25 + 20 * Math.sin(s / 20))).filter(e => e !== 'depart').length, 0);
});
test('la trace sert de fantôme', () => {
  const { trace } = rouler(70, 1.1)[1];
  assert.ok(Math.abs(lireTrace(trace, 5)[3] - 350) < 5);
  assert.equal(lireTrace(trace, 999), null);
  const pareil = ecart(trace, 400, 400 / 70);
  assert.ok(Math.abs(pareil) < .1);
  assert.ok(Math.abs(ecart(trace, 400, 400 / 70 + 1) - pareil - 1) < 1e-9);
});
test('les temps s\'écrivent à la française', () => {
  assert.deepEqual([0, 999, 12345, 59999, 61230].map(formater), ['0,00', '1,00', '12,35', '1:00,00', '1:01,23']);
});
test('un record abîmé est ignoré', () => {
  const bon = { ms: 5, empreinte: 'x', trace: [[1, 2, 3, 4]] };
  assert.deepEqual(Object.keys(nettoyerRecords({ bon, court: { ...bon, trace: [[1, 2]] }, nul: null, sans: { ms: 1 }, negatif: { ...bon, ms: -1 } })), ['bon']);
  for (const v of [null, [], 'x', 3]) assert.deepEqual(nettoyerRecords(v), {});
});
