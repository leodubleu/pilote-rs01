// L'écran de création de circuits : boutons et liste. Le dessin lui-même est dans editeur.js.
import { $, enKmh, etat } from './base.js';
import { circuitActuel, enregistrer, reg } from './donnees.js';
import { rayon } from './mesures.js';
import { circuitNeuf, copier, OBJETS } from './circuits.js';
import { aller } from './ecrans.js';
import { creerPlan } from './editeur.js';
import { t } from './textes.js';

export const plan = creerPlan({
  toile: $('plan'), panneau: () => Math.min(400, innerWidth * .46), rayon: () => Math.max(rayon(-1), rayon(1)),
  change({ long, serres, annulable, court }) {
    $('edAnnuler').disabled = !annulable;
    if (court) { $('edInfo').textContent = t('Tracé trop court : garde le bouton enfoncé et fais une boucle.'); return; }
    $('edInfo').textContent = t('Un tour fait {m} m.', { m: enKmh(long / 100) }) + (serres ? ` ${t('En rose, des virages trop serrés pour la voiture.')}` : '');
    if (annulable) { etat.circuitTouche = true; enregistrer(); }
  },
  choisi(s) {
    $('edPoint').hidden = !s; if (!s) return;
    const point = s.point !== undefined;
    $('edQuoi').textContent = t(point ? (s.point ? 'Point de la route' : 'Départ') : OBJETS[s.objet.t].nom);
    $('edDepart').hidden = !point || !s.point; $('edTourner').hidden = point || s.objet.t !== 'muret';
  },
});
export function ouvrirEditeur() {
  if (!reg.circuits.length) { reg.circuits.push(circuitNeuf(t('Mon circuit'))); etat.circuitTouche = true; enregistrer(); }
  ouvrirCircuit(circuitActuel() || reg.circuits.find(c => c === etat.circuitOuvert) || reg.circuits[0]);
}
function ouvrirCircuit(c) {
  etat.circuitOuvert = c;
  $('circuits').replaceChildren(...reg.circuits.map(k => new Option(k.nom || t('Sans nom'), k.id))); $('circuits').value = c.id;
  $('edNom').value = c.nom; $('edOter').textContent = t('Supprimer');
  plan.ouvrir(c);
}
function choisirOutil(o) { plan.outil(o); for (const b of $('outils').children) b.setAttribute('aria-checked', b.dataset.o === o); }
for (const b of $('outils').children) b.onclick = () => { b.blur(); choisirOutil(b.dataset.o); };
choisirOutil('modifier');
$('circuits').onchange = e => { ouvrirCircuit(reg.circuits.find(c => c.id === e.target.value)); etat.circuitTouche = true; };
$('edNom').oninput = e => { etat.circuitOuvert.nom = e.target.value; $('circuits').selectedOptions[0].text = e.target.value || t('Sans nom'); etat.circuitTouche = true; enregistrer(); };
const ajouterCircuit = c => { if (reg.circuits.length >= 60) return; reg.circuits.push(c); ouvrirCircuit(c); etat.circuitTouche = true; enregistrer(); $('edNom').select(); };
$('edNeuf').onclick = () => ajouterCircuit(circuitNeuf(t('Circuit {n}', { n: reg.circuits.length + 1 })));
$('edCopier').onclick = () => ajouterCircuit(copier(etat.circuitOuvert, t('{nom} (copie)', { nom: etat.circuitOuvert.nom }).slice(0, 40)));
$('edOter').onclick = e => {
  const b = e.currentTarget;
  if (b.textContent === t('Supprimer')) { b.textContent = t('Vraiment ?'); setTimeout(() => { b.textContent = t('Supprimer'); }, 2500); return; }
  delete reg.records['perso:' + etat.circuitOuvert.id];
  reg.circuits = reg.circuits.filter(c => c !== etat.circuitOuvert);
  if (!reg.circuits.length) reg.circuits.push(circuitNeuf(t('Mon circuit')));
  etat.circuitTouche = true; ouvrirCircuit(reg.circuits[0]); enregistrer();
};
for (const [id, f] of [['edAnnuler', () => plan.annuler()], ['edSens', () => plan.inverser()], ['edVider', () => plan.viderObjets()], ['edEnlever', () => plan.oter()], ['edTourner', () => plan.tourner(15)], ['edDepart', () => plan.departIci()]])
  $(id).onclick = e => { e.currentTarget.blur(); f(); };
$('edEssayer').onclick = () => { etat.circuitTouche ||= reg.carte !== 'perso:' + etat.circuitOuvert.id; aller('conduite'); };
