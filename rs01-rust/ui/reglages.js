// Le panneau Réglages : modes, corrections et mesures faites avec la vraie voiture.
import { $, borner, CRANS, enKmh, etat, montrerPanneau, PREMIER } from './base.js';
import { enregistrer, MODES, reg, remettreOrigine } from './donnees.js';
import { angleMax, kmh, mesure } from './mesures.js';
import { arreterProgramme } from './atelier.js';
import { commande } from './conduite.js';
import { envoyer } from './liaison.js';

MODES.forEach((m, i) => {
  const b = document.createElement('button');
  b.setAttribute('role', 'radio');
  b.innerHTML = `${m.nom}<small></small>`;
  b.onclick = () => choisirMode(i);
  $('modes').append(b);
  const l = document.createElement('label');
  l.className = 'ligne';
  l.innerHTML = `Vitesse max ${m.nom} <output></output><input type="range" min="${PREMIER}" max="7" step="1">`;
  l.querySelector('input').oninput = e => { reg.max[i] = +e.target.value; afficherReglages(); enregistrer(); };
  $('limites').append(l);
});
export function choisirMode(i) { reg.mode = i; afficherReglages(); enregistrer(); }
function afficherReglages() {
  [...$('modes').children].forEach((b, i) => {
    b.setAttribute('aria-checked', i === reg.mode);
    b.querySelector('small').textContent = `${enKmh(kmh(reg.max[i]))} km/h`;
  });
  [...$('limites').children].forEach((l, i) => {
    l.querySelector('input').value = reg.max[i];
    l.querySelector('output').textContent = `cran ${reg.max[i]}, ${enKmh(kmh(reg.max[i]))} km/h`;
  });
  $('limite').style.left = `${reg.max[reg.mode] / CRANS * 100}%`;
  $('origine').textContent = Object.keys(reg.mesures).some(n => n >= PREMIER && mesure(n) !== null) ? 'km/h' : 'km/h estimés';
  $('trim').value = reg.trim;
  $('trimVal').textContent = reg.trim ? `${Math.abs(reg.trim)} cran${Math.abs(reg.trim) > 1 ? 's' : ''} ${reg.trim < 0 ? 'à gauche' : 'à droite'}` : 'aucune';
  $('invGaz').checked = reg.invGaz; $('invDir').checked = reg.invDir;
}
$('trim').oninput = e => { reg.trim = +e.target.value; afficherReglages(); enregistrer(); };
$('invGaz').onchange = e => { reg.invGaz = e.target.checked; enregistrer(); };
$('invDir').onchange = e => { reg.invDir = e.target.checked; enregistrer(); };
$('defaut').onclick = () => { remettreOrigine(); afficherReglages(); enregistrer(); };
export function ouvrirReglages(oui) { montrerPanneau('reglages', oui); $('ouvrirReglages').setAttribute('aria-expanded', oui); }
$('ouvrirReglages').onclick = () => ouvrirReglages(!$('reglages').classList.contains('ouvert'));
$('copierJournal').onclick = e => {
  const b = e.currentTarget, choix = getSelection();
  choix.selectAllChildren($('lignes'));
  b.textContent = document.execCommand('copy') ? 'Copié' : 'Fais Cmd + C';
  setTimeout(() => { b.textContent = 'Copier le journal'; }, 2000);
};
afficherReglages();

// Rend les flèches à la conduite dès qu'un curseur est relâché à la souris.
$('reglages').addEventListener('pointerup', e => e.target.type === 'range' && e.target.blur());

/* ---------- Mesure des vitesses ---------- */
export function arreterTest(fini = false) {
  arreterProgramme();
  if (!etat.test) return;
  if (fini && etat.test.volant && etat.test.depart && !etat.test.manuel) {
    // Moins d'une seconde n'est pas un demi-tour : on ne retient rien.
    const s = (performance.now() - etat.test.depart) / 1000;
    if (s > 1) { reg.braquage[etat.test.volant < 0 ? 'tg' : 'td'] = +s.toFixed(2); afficherBraquage(); enregistrer(); }
  }
  etat.test.minuteries.forEach(clearTimeout);
  const etaitVirage = etat.test.volant !== 0, { manuel } = etat.test;
  etat.test = null;
  if (manuel) { $('dbgMsg').textContent = 'Arrêté.'; envoyer(commande()); return; }
  $(etaitVirage ? 'consigneB' : 'consigne').textContent = etaitVirage
    ? 'Mesure l\'écart entre le départ et l\'arrivée, au milieu des roues arrière.' : 'Essai arrêté.';
}
function lancerTest(cran, secondes) {
  arreterTest();
  const t = etat.test = { cran, volant: 0, roule: false, minuteries: [] };
  $('consigne').textContent = `Cran ${cran} pendant ${secondes} s : départ dans 2 secondes…`;
  const apres = (ms, f) => t.minuteries.push(setTimeout(f, ms));
  apres(2000, () => { t.roule = true; $('consigne').textContent = 'Elle roule…'; envoyer(commande()); });
  apres(2000 + secondes * 1000, () => {
    t.roule = false; etat.gaz = 0; envoyer(commande()); etat.test = null;
    $('consigne').textContent = `Mesure la distance parcourue et note-la, cran ${cran}, colonne ${secondes} s.`;
  });
}
const remplir = [];                // une fonction par ligne du tableau
for (let n = PREMIER; n <= CRANS; n++) {
  const tr = document.createElement('tr');
  tr.innerHTML = `<th scope="row">${n}</th>` + [1, 2].map(s =>
    `<td><button disabled aria-label="Rouler ${s} s au cran ${n}">▶</button><input type="number" min="0" max="2000" step="any" inputmode="decimal" placeholder="cm" aria-label="Distance en cm, cran ${n}, ${s} s"></td>`).join('') + '<td></td>';
  const champs = tr.querySelectorAll('input');
  const montrerMesure = () => { const v = mesure(n); tr.lastChild.textContent = v === null ? '' : enKmh(v); };
  remplir.push(() => { champs.forEach((c, i) => { c.value = reg.mesures[n]?.[i] ?? ''; }); montrerMesure(); });
  champs.forEach(c => {
    c.oninput = () => {
      reg.mesures[n] = [...champs].map(x => x.value === '' ? '' : +x.value);
      montrerMesure(); afficherReglages(); enregistrer();
    };
  });
  tr.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { b.blur(); lancerTest(n, i + 1); }; });
  remplir[remplir.length - 1]();
  $('mesures').append(tr);
}

/* ---------- Mesure du braquage ----------
   La voiture fait un demi-tour, roues à fond. L'écart entre départ et arrivée vaut deux fois
   le rayon R ; l'angle des roues vaut atan(empattement / R). S'arrêter un peu trop tôt ou
   trop tard change peu l'écart : 20 degrés d'erreur ne le faussent que de 3 %. */
function afficherBraquage() {
  for (const [cote, s] of [['g', -1], ['d', 1]]) {
    const e = reg.braquage[cote], t = reg.braquage['t' + cote], duree = t > 0 ? `, demi-tour en ${enKmh(t)} s` : '';
    $('angle_' + cote).textContent = e > 0 && reg.braquage.empattement > 0
      ? `${Math.round(angleMax(s) * 180 / Math.PI)}°, rayon ${Math.round(e / 2)} cm${duree}` : duree.slice(2);
  }
}
for (const id of ['empattement', 'g', 'd']) $('br_' + id).oninput = e => {
  reg.braquage[id] = e.target.value === '' ? '' : +e.target.value;
  afficherBraquage(); enregistrer();
};
for (const [id, volant] of [['tourG', -1], ['tourD', 1]]) $(id).onclick = e => {
  e.currentTarget.blur();
  arreterTest();
  const t = etat.test = { cran: PREMIER, volant, roule: false, minuteries: [] };
  $('consigneB').textContent = 'Départ dans 2 secondes…';
  t.minuteries.push(setTimeout(() => { t.roule = true; t.depart = performance.now(); $('consigneB').textContent = 'Appuie sur Espace quand elle a fait demi-tour.'; }, 2000), setTimeout(arreterTest, 17000));
};

/* Débogage : un ordre brut pendant une seconde, crans 1 à 3 compris. */
$('dbgEnvoyer').onclick = e => {
  e.currentTarget.blur(); arreterTest();
  const v = borner(Math.round(+$('dbgV').value || 0), -CRANS, CRANS), d = borner(Math.round(+$('dbgD').value || 0), -CRANS, CRANS);
  etat.test = { cran: v, volant: d / CRANS, roule: true, manuel: true, minuteries: [setTimeout(arreterTest, 1000)] };
  $('dbgMsg').textContent = `Vitesse ${v}, direction ${d}…`; envoyer(commande());
};
/** Remet dans les champs ce qui vient d'être relu sur le disque. */
export function afficherMesures() {
  for (const id of ['empattement', 'g', 'd']) $('br_' + id).value = reg.braquage[id];
  remplir.forEach(f => f());
  afficherReglages(); afficherBraquage();
}
