// Chrono, record et fantôme. Seulement en simulation : la vraie voiture ne renvoie pas sa position.
import { $, etat, position } from './base.js';
import { circuitActuel, enregistrer, MODES, reg } from './donnees.js';
import { scene } from './scene.js';
import { ecart, formater, lireTrace } from './chrono.js';
import { empreinte } from './circuits.js';
import { sons } from './sons.js';
import { t } from './textes.js';
import { creerVoiture } from './voiture.js';

function record() { const r = reg.records[reg.carte]; return r && r.empreinte === empreinte(circuitActuel()) ? r : null; }
let fantome = null, annonce = 0;
export function chargerFantome() {
  fantome?.detruire(); fantome = null;
  const r = etat.carte?.courbe && reg.jeu.fantome && record();
  if (!r) return;
  fantome = creerVoiture({ ...r.skin, faisceaux: false });
  fantome.racine.traverse(o => {
    o.castShadow = o.receiveShadow = false;
    for (const m of [o.material].flat()) if (m) { m.transparent = true; m.opacity = .32; }
  });
  fantome.racine.visible = false; scene.add(fantome.racine);
}
const enCourse = () => etat.chrono && etat.ecran === 'conduite' && etat.statut !== 'connecte' && !etat.prog && !etat.test;
export function chronometrer(dt) {
  const actif = enCourse(), r = actif && record();
  $('chrono').hidden = !actif;
  if (!actif) { if (fantome) fantome.racine.visible = false; return; }
  const evenement = etat.chrono.avancer(position.x, position.z, etat.cap, dt), e = etat.chrono.etat;
  if (evenement === 'depart') { sons.depart(); annonce = 0; }
  else if (evenement) {
    const mieux = !r || evenement.ms < r.ms;
    $('annonce').textContent = mieux ? (r ? t('Record battu de {t} s !', { t: formater(r.ms - evenement.ms) }) : t('Premier temps enregistré !')) : t('{t}, à {d} du record', { t: formater(evenement.ms), d: formater(evenement.ms - r.ms) });
    $('annonce').className = mieux ? 'record' : ''; annonce = performance.now() + 3500;
    if (mieux) {
      reg.records[reg.carte] = { ms: evenement.ms, mode: MODES[reg.mode].nom, empreinte: empreinte(circuitActuel()), skin: { ...reg.skin }, trace: evenement.trace };
      sons.record(); enregistrer(); chargerFantome(); afficherJeu();
    } else sons.tour();
  }
  const q = fantome && e.enTour && lireTrace(record().trace, e.temps);
  if (fantome) {
    fantome.racine.visible = !!q;
    if (q) { fantome.racine.position.set(q[0], etat.carte.hauteur(q[0], q[1]), q[1]); fantome.racine.rotation.y = q[2]; }
  }
  $('temps').textContent = formater(e.enTour ? e.temps * 1000 : 0);
  const d = r && e.enTour && !e.horsPiste ? ecart(r.trace, e.fait, e.temps) : null;
  $('ecart').textContent = d === null || Math.abs(d) >= 100 ? '' : `${d < 0 ? '-' : '+'}${formater(Math.abs(d) * 1000)}`;
  $('ecart').className = d < 0 ? 'devant' : 'derriere';
  $('recordInfo').textContent = r ? t('Record {t}, {mode}', { t: formater(r.ms), mode: t(String(r.mode)) }) : t('Pas encore de record');
  $('dernierInfo').textContent = e.dernier ? t('Dernier {t}', { t: formater(e.dernier) }) : '';
  $('annonce').hidden = !e.horsPiste && performance.now() > annonce;
  if (e.horsPiste) { $('annonce').textContent = t('Hors piste : reviens où tu es sorti, ou R pour recommencer'); $('annonce').className = ''; annonce = 0; }
}
export function afficherJeu() {
  const { fantome: f, sons: s, volume } = reg.jeu;
  $('fantome').checked = f; $('sons').checked = s; $('volume').value = volume; $('volume').disabled = !s;
  sons.regler(s, volume / 100);
  if (etat.carte && !!fantome !== !!(f && etat.carte.courbe && record())) chargerFantome();
  $('effacerRecord').disabled = !record();
  $('effacerRecord').textContent = t('Effacer le record de ce circuit');
}
$('fantome').onchange = e => { reg.jeu.fantome = e.target.checked; afficherJeu(); enregistrer(); };
$('sons').onchange = e => { reg.jeu.sons = e.target.checked; sons.reveiller(); afficherJeu(); enregistrer(); };
$('volume').oninput = e => { reg.jeu.volume = +e.target.value; sons.regler(reg.jeu.sons, reg.jeu.volume / 100); enregistrer(); };
$('effacerRecord').onclick = e => {
  if (e.currentTarget.textContent !== t('Vraiment effacer ?')) { e.currentTarget.textContent = t('Vraiment effacer ?'); return; }
  delete reg.records[reg.carte]; chargerFantome(); afficherJeu(); enregistrer();
};
addEventListener('pointerdown', () => sons.reveiller());
