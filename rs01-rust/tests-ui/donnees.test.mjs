import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { circuitNeuf } from '../ui/circuits.js';
import { adopter, circuitActuel, reg, remettreOrigine } from '../ui/donnees.js';

const ORIGINE = structuredClone(reg);
beforeEach(() => Object.assign(reg, structuredClone(ORIGINE)));

test('ce qu\'on enregistre se relit à l\'identique', () => {
  const c = circuitNeuf('Ma piste');
  Object.assign(reg, { mode: 3, trim: -1, invDir: true, circuits: [c], carte: 'perso:' + c.id, jeu: { fantome: false, sons: false, volume: 20 } });
  const avant = structuredClone(reg);
  Object.assign(reg, structuredClone(ORIGINE));
  adopter(JSON.parse(JSON.stringify(avant)));
  assert.deepEqual(reg, avant);
  assert.equal(circuitActuel().nom, 'Ma piste');
});
test('un fichier de la v2.0, sans cartes ni circuits, garde ses mesures', () => {
  adopter({ mode: 2, max: [4, 5, 6, 7], mesures: { 4: [30, 60], 5: ['', ''] }, braquage: { empattement: 12.3, g: 62, d: '' }, skin: { modele: 'gt', palette: 'rouge', no: '7' } });
  assert.deepEqual(reg.mesures, { 4: [30, 60], 5: ['', ''] });
  assert.equal(reg.braquage.g, 62);
  assert.equal(reg.skin.no, '7');
  assert.equal(reg.carte, 'circuit');
  assert.deepEqual(reg.prog, ORIGINE.prog);
});
test('un fichier abîmé laisse des réglages utilisables', () => {
  for (const v of [null, 3, 'x', [], {}]) { adopter(v); assert.deepEqual(reg, ORIGINE); }
  adopter({
    mode: 99, max: [0, 'x', 6], trim: 1e9, mesures: { 4: 'x', 9: [1, 2], 5: [-1, 1e9] }, braquage: { empattement: -3 },
    skin: { modele: 'constructor', palette: '__proto__', no: '<b>' }, prog: { actif: 7, liste: [null] }, circuits: [4], records: 5, jeu: { volume: 'fort' }, debug: null, carte: 'perso:absent',
  });
  assert.deepEqual([reg.mode, reg.max, reg.trim], [ORIGINE.mode, [4, 5, 6, 7], 0]);
  assert.deepEqual(reg.mesures, { 5: ['', ''] });
  assert.equal(reg.braquage.empattement, 12.3);
  assert.deepEqual(reg.skin, ORIGINE.skin);
  assert.deepEqual(reg.prog, { liste: [{ nom: '', blocs: [] }], actif: 0 });
  assert.deepEqual([reg.circuits, reg.records, reg.carte, reg.jeu.volume], [[], {}, 'circuit', 50]);
});
test('remettre les réglages d\'usine ne touche pas aux créations', () => {
  const c = circuitNeuf('a');
  Object.assign(reg, { mode: 3, trim: 2, circuits: [c] }); reg.mesures[4] = [1, 2]; reg.max[0] = 7;
  remettreOrigine();
  assert.deepEqual([reg.mode, reg.trim, reg.max], [ORIGINE.mode, 0, ORIGINE.max]);
  assert.deepEqual([reg.circuits, reg.mesures[4]], [[c], [1, 2]]);
});
