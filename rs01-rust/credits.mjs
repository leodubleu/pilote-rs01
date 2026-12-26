// Écrit CREDITS.txt : la licence de Pilobrik et celles de tout ce que l'appli contient.
// Usage : node credits.mjs <cible Rust> <fichier>
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [cible, sortie] = process.argv.slice(2);
if (!cible || !sortie) throw new Error('Usage : node credits.mjs <cible Rust> <fichier>');
const ici = import.meta.dirname, lire = (...p) => readFileSync(join(...p), 'utf8').replaceAll('\r\n', '\n').trim();
const MIT = lire(ici, '../LICENSE').replace(/^[\s\S]*?(?=Permission is hereby)/, '');

const { packages, resolve } = JSON.parse(execFileSync('cargo', ['metadata', '--format-version', '1', '--locked', '--filter-platform', cible], { cwd: ici, maxBuffer: 1 << 28 }));
const utiles = new Set(resolve.nodes.map(n => n.id));
const parTexte = new Map();                   // une licence identique n'est écrite qu'une fois
for (const p of packages.filter(p => utiles.has(p.id) && p.name !== 'pilobrik')) {
  const d = dirname(p.manifest_path), fichiers = readdirSync(d).filter(f => /^(licen[sc]e|copying|unlicense|copyright|notice)/i.test(f) && !/\.(rs|toml)$/i.test(f));
  let textes = fichiers.filter(f => { try { return lire(d, f); } catch (e) { if (e.code === 'EISDIR') return false; throw e; } }).map(f => lire(d, f));
  if (!textes.length) {
    if (!/\bMIT\b/.test(p.license ?? '')) throw new Error(`${p.name} : licence introuvable (${p.license})`);
    textes = [`MIT License\n\nCopyright (c) ${p.authors.map(a => a.replace(/\s*<.*>/, '')).join(', ') || p.repository}\n\n${MIT}`];
  }
  for (const t of textes) parTexte.set(t, [...(parTexte.get(t) ?? []), `${p.name} ${p.version} (${p.license})`]);
}
const parties = [
  ['Pilobrik', lire(ici, '../LICENSE')],
  ['Format des messages Bluetooth : BrickController2', lire(ici, 'LICENCE-brickcontroller2.txt')],
  ['3D : three.js', lire(ici, 'ui/lib/LICENSE-three.txt')],
  ['Police : Saira', lire(ici, 'ui/lib/LICENSE-saira.txt')],
  ...(cible.includes('windows') ? [['Microsoft WebView2 Loader', lire(ici, 'LICENCE-webview2.txt')]] : []),
  ...[...parTexte].map(([t, noms]) => [noms.join('\n'), t]),
];
const trait = '='.repeat(78);
writeFileSync(sortie, `Pilobrik contient les éléments suivants. Projet personnel, sans lien avec CaDA ni Renault.\nLe code source des bibliothèques Rust est sur https://crates.io.\n\n${parties.map(([nom, t]) => `${trait}\n${nom}\n${trait}\n\n${t}\n`).join('\n')}`);
