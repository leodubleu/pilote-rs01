import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CARROSSERIES, PALETTES } from '../ui/carrosseries.js';
import { CARTES } from '../ui/cartes.js';
import { OBJETS } from '../ui/circuits.js';
import { MODES } from '../ui/donnees.js';
import { BLOCS } from '../ui/programme.js';
import { connus, t } from '../ui/textes.js';

const lire = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const exiger = (textes, ou) => assert.deepEqual([...new Set(textes)].filter(x => !connus.includes(x)), [], `sans traduction dans ${ou}`);

test('tous les textes de la page ont leur traduction', () => {
  const corps = lire('ui/index.html').split('<body>')[1].replace(/<script.*?<\/script>/gs, '');
  const textes = corps.replace(/<[^>]*>/g, '\n').split('\n').map(x => x.trim()).filter(Boolean);
  exiger(textes.filter(x => x !== 'Pilobrik'), 'index.html');
  exiger([...corps.matchAll(/aria-label="([^"]*)"/g)].map(m => m[1]), 'index.html (aria-label)');
});
test('tous les textes des scripts ont leur traduction', () => {
  for (const f of readdirSync(new URL('../ui', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'textes.js')) {
    const appels = [...lire(`ui/${f}`).matchAll(/\b(?:t|traduit)\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replaceAll('\\\'', '\''));
    exiger(appels, f);
  }
  exiger([MODES, ...[CARROSSERIES, PALETTES, CARTES, OBJETS, BLOCS].map(Object.values)].flat().map(x => x.nom), 'les noms');
  exiger(Object.values(CARTES).map(c => c.texte), 'les cartes');
});
test('toutes les phrases du programme ont leur traduction', () => {
  for (const f of ['pilote', 'radio_mac', 'radio_windows']) {
    const code = lire(`src/${f}.rs`).split('#[cfg(test)]')[0];
    exiger([...code.matchAll(/(?:echouer|Refus|panne|statut\("recherche",)\s*\(?\s*"([^"]+)"/g)].map(m => m[1]), `${f}.rs`);
  }
});
test('les valeurs remplacent les accolades, sans toucher aux autres', () => {
  assert.equal(t('Dernier {t}', { t: '1,00' }), 'Dernier 1,00');
  assert.equal(t('{a} {b}', { a: '$&' }), '$& {b}');
});
