// Les infos en direct, pour comprendre ce qui se passe.
import { $, etat, position } from './base.js';
import { enregistrer, reg } from './donnees.js';
import { rendu } from './scene.js';
import { dessinerZones } from './lieux.js';
import { t } from './textes.js';

let images = 0, depuis = performance.now();
/** À appeler une fois par image affichée. */
export function compterImage() { images++; }
export function afficherDebug() {
  $('debug').hidden = !reg.debug.infos;
  $('dbgInfos').checked = reg.debug.infos; $('dbgZones').checked = reg.debug.zones;
}
$('dbgInfos').onchange = e => { reg.debug.infos = e.target.checked; afficherDebug(); enregistrer(); };
$('dbgZones').onchange = e => { reg.debug.zones = e.target.checked; dessinerZones(); enregistrer(); };
setInterval(() => {
  const ici = performance.now(), ips = images * 1000 / (ici - depuis); images = 0; depuis = ici;
  if (!reg.debug.infos) return;
  const degres = ((etat.cap * 180 / Math.PI) % 360 + 360) % 360, { calls, triangles } = rendu.info.render;
  const ligne = (nom, texte, valeurs) => t(nom).padEnd(12) + t(texte, valeurs);
  $('debug').textContent = [
    ligne('images', '{n}/s, {o} objets, {t}k triangles', { n: ips.toFixed(0), o: calls, t: (triangles / 1000).toFixed(0) }),
    ligne('lieu', `${etat.carte.nom} (${etat.ecran})`),
    ligne('position', 'x {x}  z {z} cm, cap {c}°', { x: position.x.toFixed(0), z: position.z.toFixed(0), c: degres.toFixed(0) }),
    ligne('simulation', '{v} cm/s, volant {d} %', { v: Math.abs(etat.vitesse).toFixed(0), d: (etat.direction * 100).toFixed(0) }),
    ligne('liaison', etat.statut),
    ligne('ordre', etat.statut === 'connecte' && etat.dernierOrdre ? 'vitesse {v}, direction {d}' : 'aucun', etat.dernierOrdre ?? {}),
    ligne('programme', etat.prog ? (etat.prog.reel ? 'étape {i}/{n}, voiture' : 'étape {i}/{n}, simulation') : 'arrêté', { i: etat.prog?.i + 1, n: etat.traduit.etapes.length }),
  ].join('\n');
}, 250);
