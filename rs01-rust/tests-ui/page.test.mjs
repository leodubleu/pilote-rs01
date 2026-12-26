import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const lire = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('le seul script écrit dans la page est celui que les règles autorisent', () => {
  const scripts = [...lire('ui/index.html').matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(scripts.length, 1);
  assert.ok(lire('src/fenetre.rs').includes(`'sha256-${createHash('sha256').update(scripts[0]).digest('base64')}'`));
});
