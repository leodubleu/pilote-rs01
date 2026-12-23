// Les infos en direct, pour comprendre ce qui se passe.
import { $, etat, position } from './base.js';
import { enregistrer, reg } from './donnees.js';
import { rendu } from './scene.js';
import { dessinerZones } from './lieux.js';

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
  const t = performance.now(), ips = images * 1000 / (t - depuis); images = 0; depuis = t;
  if (!reg.debug.infos) return;
  const degres = ((etat.cap * 180 / Math.PI) % 360 + 360) % 360, { calls, triangles } = rendu.info.render;
  $('debug').textContent = [
    `images      ${ips.toFixed(0)}/s, ${calls} objets, ${(triangles / 1000).toFixed(0)}k triangles`,
    `lieu        ${etat.carte.nom} (${etat.ecran})`,
    `position    x ${position.x.toFixed(0)}  z ${position.z.toFixed(0)} cm, cap ${degres.toFixed(0)}°`,
    `simulation  ${Math.abs(etat.vitesse).toFixed(0)} cm/s, volant ${(etat.direction * 100).toFixed(0)} %`,
    `liaison     ${etat.statut}`,
    `ordre       ${etat.statut === 'connecte' && etat.dernierOrdre ? `vitesse ${etat.dernierOrdre.v}, direction ${etat.dernierOrdre.d}` : 'aucun'}`,
    `programme   ${etat.prog ? `étape ${etat.prog.i + 1}/${etat.traduit.etapes.length}${etat.prog.reel ? ', voiture' : ', simulation'}` : 'arrêté'}`,
  ].join('\n');
}, 250);
