import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { creerVoiture } from './voiture.js';
import { creerDecor } from './decor.js';
import { CARROSSERIES, PALETTES } from './carrosseries.js';
import { EXEMPLES, creerEditeur, nettoyer, tracer, traduire } from './programme.js';
import { envoyer, garder, demarrer } from './liaison.js';

const $ = id => document.getElementById(id);
const borner = (v, a, b) => Math.min(b, Math.max(a, v));
const VMAX = 3.8;                 // km/h, vitesse de pointe annoncée, tant qu'on n'a pas mesuré
const CRANS = 7;                  // la voiture ne connaît que 7 vitesses et 7 angles
const PREMIER = 4;                // en dessous, le moteur n'a pas la force de la faire bouger

/* ---------- Réglages, enregistrés par l'appli ---------- */
const MODES = [
  { nom: 'Débutant', max: 4 }, { nom: 'Ville', max: 5 },
  { nom: 'Sport', max: 6 }, { nom: 'Course', max: 7 },
];
const ORIGINE = {
  mode: 1, max: MODES.map(m => m.max), trim: 0, invGaz: false, invDir: false,
  mesures: { 4: [27.5, 58.5], 5: [50.5, 122], 6: [95, 171], 7: [131, 246] },   // relevées le 22/12/2026
  braquage: { empattement: 12.3, g: '', d: '', tg: 0, td: 0 },                  // cm, et durée d'un demi-tour en s
  skin: { modele: 'gt', palette: 'jaune', no: '01' },
  prog: { actif: 0, liste: EXEMPLES },
};
let reg = structuredClone(ORIGINE);
const enregistrer = () => garder(reg);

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
/* Vitesse d'un cran : mesurée si on l'a, sinon déduite des voisins ou de la notice.
   Mesurer 1 s puis 2 s et soustraire élimine le démarrage et l'arrêt. */
function mesure(n) {
  const m = reg.mesures[n];
  return m && m[0] !== '' && m[1] !== '' && m[1] >= m[0] ? (m[1] - m[0]) * .036 : null;
}
function kmh(cran) {
  if (cran < PREMIER) return 0;
  const pts = [[PREMIER - 1, 0]];
  for (let n = PREMIER; n <= CRANS; n++) { const v = mesure(n); if (v !== null) pts.push([n, v]); }
  if (pts.length === 1) return VMAX * (cran - PREMIER + 1) / (CRANS - PREMIER + 1);
  const i = pts.findIndex(p => p[0] >= cran);
  if (i < 0) { const [n, v] = pts[pts.length - 1]; return v + (VMAX - v) * (cran - n) / (CRANS - n || 1); }
  const [a, va] = pts[i - 1], [b, vb] = pts[i];
  return va + (vb - va) * (cran - a) / (b - a);
}
const enKmh = v => v.toFixed(1).replace('.', ',');
function choisirMode(i) { reg.mode = i; afficherReglages(); enregistrer(); }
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
$('defaut').onclick = () => { reg = { ...structuredClone(ORIGINE), mesures: reg.mesures, braquage: reg.braquage, skin: reg.skin, prog: reg.prog }; afficherReglages(); enregistrer(); };
$('ouvrirReglages').onclick = () => {
  const r = $('reglages'); r.hidden = !r.hidden;
  $('ouvrirReglages').setAttribute('aria-expanded', !r.hidden);
};
$('copierJournal').onclick = e => {
  const b = e.currentTarget, choix = getSelection();
  choix.selectAllChildren($('lignes'));
  b.textContent = document.execCommand('copy') ? 'Copié' : 'Fais Cmd + C';
  setTimeout(() => { b.textContent = 'Copier le journal'; }, 2000);
};
afficherReglages();

// Rend les flèches à la conduite dès qu'un curseur est relâché à la souris.
$('reglages').addEventListener('pointerup', e => e.target.type === 'range' && e.target.blur());

/* Programme en cours : { i, e, t0, fait, pousse, minuterie, reel }. Voir « Atelier ». */
let aLAtelier = false, prog = null, traduit = { etapes: [], ms: 0 };

/* ---------- Mesure des vitesses ---------- */
let test = null;                  // { cran, volant, roule, minuteries }
function arreterTest(fini = false) {
  arreterProgramme();
  if (!test) return;
  if (fini && test.volant && test.depart) {
    // Moins d'une seconde n'est pas un demi-tour : on ne retient rien.
    const s = (performance.now() - test.depart) / 1000;
    if (s > 1) { reg.braquage[test.volant < 0 ? 'tg' : 'td'] = +s.toFixed(2); afficherBraquage(); enregistrer(); }
  }
  test.minuteries.forEach(clearTimeout);
  const etaitVirage = test.volant !== 0;
  test = null;
  $(etaitVirage ? 'consigneB' : 'consigne').textContent = etaitVirage
    ? 'Mesure l\'écart entre le départ et l\'arrivée, au milieu des roues arrière.' : 'Essai arrêté.';
}
function lancerTest(cran, secondes) {
  arreterTest();
  const t = test = { cran, volant: 0, roule: false, minuteries: [] };
  $('consigne').textContent = `Cran ${cran} pendant ${secondes} s : départ dans 2 secondes…`;
  const apres = (ms, f) => t.minuteries.push(setTimeout(f, ms));
  apres(2000, () => { t.roule = true; $('consigne').textContent = 'Elle roule…'; envoyer(commande()); });
  apres(2000 + secondes * 1000, () => {
    t.roule = false; gaz = 0; envoyer(commande()); test = null;
    $('consigne').textContent = `Mesure la distance parcourue et note-la, cran ${cran}, colonne ${secondes} s.`;
  });
}
const remplir = [];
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
const ANGLE_SUPPOSE = 23;         // degrés, tant qu'on n'a pas mesuré
function angleMax(cote) {
  const { empattement: e, g, d } = reg.braquage, ecart = (cote < 0 ? g || d : d || g);
  return e > 0 && ecart > 0 ? Math.atan(2 * e / ecart) : ANGLE_SUPPOSE * Math.PI / 180;
}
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
  const t = test = { cran: PREMIER, volant, roule: false, minuteries: [] };
  $('consigneB').textContent = 'Départ dans 2 secondes…';
  t.minuteries.push(setTimeout(() => { t.roule = true; t.depart = performance.now(); $('consigneB').textContent = 'Appuie sur Espace quand elle a fait demi-tour.'; }, 2000), setTimeout(arreterTest, 17000));
};

/* ---------- Clavier et boutons ---------- */
// Par position physique : ZQSD sur un clavier AZERTY, WASD sur un QWERTY.
const CODES = { KeyW: 'haut', KeyA: 'gauche', KeyS: 'bas', KeyD: 'droite', ArrowUp: 'haut', ArrowLeft: 'gauche', ArrowDown: 'bas', ArrowRight: 'droite' };
const appuis = { haut: new Set(), bas: new Set(), gauche: new Set(), droite: new Set() };
let phares = false, camera_ = 0, frein = false;
const touches = Object.fromEntries([...document.querySelectorAll('#touches button')].map(b => [b.dataset.t, b]));
const montrer = () => { for (const t in appuis) touches[t].classList.toggle('actif', appuis[t].size > 0); };
function toutLacher() {
  arreterTest();
  for (const s of Object.values(appuis)) s.clear();
  frein = false; montrer();
}

addEventListener('keydown', e => {
  if (prog && !e.metaKey && (CODES[e.code] || ['Space', 'Escape'].includes(e.code))) { arreterProgramme('Arrêté.'); e.preventDefault(); return; }
  if (e.code === 'Escape') { arreterTest(); fermerGarage(); fermerAtelier(); }
  if (e.target.matches?.('input[type=number], input[type=text], select, .tete')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return toutLacher();   // macOS perd les relâchements avec Cmd
  const reglette = e.target.type === 'range' && e.code.startsWith('Arrow');
  const t = CODES[e.code];
  if (t && !reglette && !auGarage && !aLAtelier) { appuis[t].add(e.code); montrer(); e.preventDefault(); return; }
  if (e.code === 'Space' && !e.target.matches?.('button, input, summary')) { arreterTest(true); frein = true; e.preventDefault(); return; }
  if (e.repeat) return;
  const chiffre = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (chiffre) choisirMode(chiffre[1] - 1);
  else if (e.code === 'KeyL') phares = !phares;
  else if (e.code === 'KeyC') camera_ = (camera_ + 1) % 3;
  else if (e.code === 'KeyR') recentrer();
  else if (e.code === 'KeyG') $('ouvrirGarage').click();
  else if (e.code === 'KeyP') $('ouvrirAtelier').click();
});
addEventListener('keyup', e => {
  const t = CODES[e.code];
  if (t) { appuis[t].delete(e.code); montrer(); }
  if (e.code === 'Space') frein = false;
});
addEventListener('blur', toutLacher);
document.addEventListener('visibilitychange', () => document.hidden && toutLacher());
for (const [t, b] of Object.entries(touches)) {
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); appuis[t].add('doigt'); montrer(); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { appuis[t].delete('doigt'); montrer(); };
}

/* ---------- Liaison avec le programme Rust ---------- */
let statut = 'deconnecte';
function afficherStatut({ statut: s, message }) {
  statut = s;
  const textes = {
    deconnecte: 'Voiture non connectée : tu conduis en simulation',
    recherche: message || 'Recherche de la voiture… garde-la allumée, tout près du Mac',
    connecte: `${message} connectée`,
    erreur: message,
  };
  $('statut').textContent = textes[s];
  $('statut').className = s;
  $('connexion').textContent = { connecte: 'Déconnecter', recherche: 'Annuler', erreur: 'Réessayer' }[s] || 'Connecter la voiture';
  if (s !== 'connecte' && (test || prog?.reel)) arreterTest();
  $('lancer').disabled = !prog && s !== 'connecte';
  for (const b of document.querySelectorAll('#mesures button, #tourG, #tourD')) b.disabled = s !== 'connecte';
}
afficherStatut({ statut });
$('connexion').onclick = e => {
  e.currentTarget.blur();
  envoyer({ type: ['connecte', 'recherche'].includes(statut) ? 'deconnecter' : 'connecter' });
};
function noter(ligne) {
  const l = $('lignes'), enBas = l.scrollHeight - l.scrollTop - l.clientHeight < 30;
  l.append(`${new Date().toLocaleTimeString('fr-FR')}  ${ligne}\n`);
  while (l.childNodes.length > 300) l.firstChild.remove();
  if (enBas) l.scrollTop = l.scrollHeight;
}

/* ---------- Conduite ---------- */
let gaz = 0, direction = 0, vitesse = 0, cap = 0, roulis = 0, tangage = 0, freine = false;
const position = new THREE.Vector3();
const vers = (v, cible, pas) => v + borner(cible - v, -pas, pas);

function conduire(dt) {
  if (prog) return suivreProgramme(dt);
  const max = reg.max[reg.mode] / CRANS;
  const y = frein ? 0 : (appuis.haut.size > 0) - (appuis.bas.size > 0);
  const x = (appuis.droite.size > 0) - (appuis.gauche.size > 0);
  // Montée des gaz progressive, coupure immédiate.
  gaz = test ? (test.roule ? test.cran / CRANS : 0)
    : y === 0 || y * gaz < 0 ? 0 : borner(vers(Math.abs(gaz) < PREMIER / CRANS ? y * PREMIER / CRANS : gaz, y * max, dt * 1.6), -max, max);
  direction = vers(direction, test ? test.volant : x, dt * 7);

  const cible = Math.sign(gaz) * kmh(Math.abs(gaz) * CRANS) * 27.78;     // cm/s
  const avant = vitesse;
  freine = (gaz === 0 && Math.abs(vitesse) > 4) || frein;
  vitesse += (cible - vitesse) * (1 - Math.exp(-dt * (frein ? 11 : gaz ? 5 : 3.5)));
  if (!gaz && Math.abs(vitesse) < .3) vitesse = 0;
  const tourne = vitesse / (reg.braquage.empattement || 12.3) * Math.tan(-direction * angleMax(direction));
  cap += tourne * dt;
  position.x += Math.sin(cap) * vitesse * dt;
  position.z += Math.cos(cap) * vitesse * dt;

  const accel = (vitesse - avant) / dt;
  const k = 1 - Math.exp(-dt * 9);
  roulis += (borner(tourne * vitesse * .00028, -.09, .09) - roulis) * k;
  tangage += (borner(-accel * .00016, -.045, .045) - tangage) * k;
}
function commande() {
  if (prog) return ordre(prog.reel && prog.pousse ? prog.e.cran : 0, prog.reel ? prog.e.volant : 0);
  const g = test ? (test.roule ? test.cran / CRANS : 0) : gaz;     // l'essai n'attend pas l'image suivante
  return ordre(Math.round(g * CRANS), test ? test.volant : direction);
}
function ordre(v, volant) {
  const d = borner(Math.round(volant * CRANS) + reg.trim, -CRANS, CRANS);
  return { type: 'cmd', v: reg.invGaz ? -v : v, d: reg.invDir ? -d : d };
}
setInterval(() => { if (statut === 'connecte') envoyer(commande()); }, 50);

/* ---------- Scène ---------- */
const rendu = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true });
rendu.shadowMap.enabled = true;
rendu.toneMapping = THREE.ACESFilmicToneMapping;
rendu.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe4d8c4);
const brume = scene.fog = new THREE.Fog(0xe4d8c4, 260, 900);
const pm = new THREE.PMREMGenerator(rendu);
scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .38;
const soleil = new THREE.DirectionalLight(0xfff0d8, 2.1);
soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 260 });
soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .06;
scene.add(soleil, soleil.target);

await document.fonts.load('700 78px Saira').catch(() => {});
const decor = creerDecor(scene);
let voiture = creerVoiture(reg.skin);
scene.add(voiture.racine);
const camera = new THREE.PerspectiveCamera(42, 1, 1, 8000);
const regard = new THREE.Vector3(), voulu = new THREE.Vector3(), cibleR = new THREE.Vector3();
let capCam = 0, pret = false;

function recentrer() {
  position.set(decor.depart.x, 0, decor.depart.z);
  cap = capCam = decor.depart.cap; vitesse = 0; pret = false;
  if (aLAtelier) { origineProg = { x: position.x, z: position.z, cap }; verifierProgramme(); }
}
position.set(decor.depart.x, 0, decor.depart.z); cap = capCam = decor.depart.cap;

/* ---------- Garage ---------- */
let auGarage = false, tour = .7;
const nomFichier = (m, p) => `${m}-${p}`;
const vignettes = new Map();
function photographier(palette) {
  // Une petite photo de chaque modèle dans la couleur choisie, gardée en mémoire.
  const manquants = Object.keys(CARROSSERIES).filter(m => !vignettes.has(nomFichier(m, palette)));
  if (!manquants.length) return;
  const l = 264, h = 150, studio = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, l / h, 1, 200);
  studio.environment = scene.environment; studio.environmentIntensity = .5; studio.background = new THREE.Color(0xe6e2d6);
  const lampe = new THREE.DirectionalLight(0xffffff, 2.2); lampe.position.set(20, 30, 24); studio.add(lampe);
  cam.position.set(23, 13, 29); cam.lookAt(0, 2.3, 0);
  const cible = new THREE.WebGLRenderTarget(l, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(l * h * 4);
  const toile = document.createElement('canvas'); toile.width = l; toile.height = h;
  for (const m of manquants) {
    const v = creerVoiture({ ...reg.skin, modele: m, palette, faisceaux: false });
    studio.add(v.racine);
    rendu.setRenderTarget(cible); rendu.render(studio, cam);
    rendu.readRenderTargetPixels(cible, 0, 0, l, h, px); rendu.setRenderTarget(null);
    const image = toile.getContext('2d').createImageData(l, h);
    for (let y = 0; y < h; y++) image.data.set(px.subarray((h - 1 - y) * l * 4, (h - y) * l * 4), y * l * 4);   // la carte graphique lit de bas en haut
    toile.getContext('2d').putImageData(image, 0, 0);
    vignettes.set(nomFichier(m, palette), toile.toDataURL('image/jpeg', .85));
    v.detruire();
  }
  cible.dispose();
}
function changerSkin(plus) {
  Object.assign(reg.skin, plus);
  voiture.detruire();
  voiture = creerVoiture(reg.skin);
  scene.add(voiture.racine);
  afficherGarage(); enregistrer();
}
function afficherGarage() {
  const { modele, palette, no } = reg.skin;
  if (auGarage) photographier(palette);
  for (const b of $('modeles').children) {
    b.setAttribute('aria-checked', b.dataset.m === modele);
    const v = vignettes.get(nomFichier(b.dataset.m, palette));
    if (v) b.querySelector('img').src = v;
  }
  for (const b of $('couleurs').children) b.setAttribute('aria-checked', b.dataset.p === palette);
  $('nomCouleur').textContent = PALETTES[palette].nom;
  if (document.activeElement !== $('no')) $('no').value = no;
}
for (const [m, { nom }] of Object.entries(CARROSSERIES)) {
  const b = document.createElement('button');
  b.dataset.m = m; b.setAttribute('role', 'radio');
  b.innerHTML = `<img alt="" width="132" height="75"><span>${nom}</span>`;
  b.onclick = () => changerSkin({ modele: m });
  $('modeles').append(b);
}
for (const [p, { nom, c }] of Object.entries(PALETTES)) {
  const b = document.createElement('button'), [x, y] = c.map(v => '#' + v.toString(16).padStart(6, '0'));
  b.dataset.p = p; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', nom); b.title = nom;
  b.style.background = `linear-gradient(135deg, ${x} 0 62%, ${y} 62%)`;
  b.onclick = () => changerSkin({ palette: p });
  $('couleurs').append(b);
}
$('no').oninput = e => { const v = e.target.value.replace(/[^0-9]/g, '').slice(0, 2); e.target.value = v; if (v) changerSkin({ no: v }); };

/* ---------- Atelier : le mode programmation ---------- */
let origineProg = { x: 0, z: 0, cap: 0 };
const vue = { x: 0, z: 0, r: 60 };
const mesuree = n => (mesure(n) > 0 && reg.mesures[n][0] > 0 ? reg.mesures[n] : null);
const rayon = cote => (reg.braquage.empattement || 12.3) / Math.tan(angleMax(cote));
const modele = {
  cran: m => reg.max[m],
  // Les distances relevées à 1 s et 2 s comprennent le démarrage et l'arrêt.
  distance(n, s) { const m = mesuree(n); return m ? (s <= 1 ? m[0] * s : m[0] + (s - 1) * (m[1] - m[0])) : kmh(n) * 27.78 * s; },
  duree(n, cm) { const m = mesuree(n); return Math.max(.15, m ? (cm <= m[0] ? cm / m[0] : 1 + (cm - m[0]) / (m[1] - m[0])) : cm / (kmh(n) * 27.78)); },
  // Les virages se font au cran le plus lent, celui du demi-tour chronométré.
  virage(cote, degres) {
    const cm = degres * Math.PI / 180 * rayon(cote), { tg, td } = reg.braquage, t = cote < 0 ? tg || td : td || tg;
    return { cran: PREMIER, cm, s: t > 0 ? t * degres / 180 : this.duree(PREMIER, cm) };
  },
};
const pointilles = new THREE.InstancedMesh(new THREE.CircleGeometry(.75, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc800, toneMapped: false }), 1500);
pointilles.position.y = .12; pointilles.count = 0; pointilles.frustumCulled = false; pointilles.visible = false;
scene.add(pointilles);

const enCours = () => reg.prog.liste[reg.prog.actif];
const editeur = creerEditeur({ pile: $('pile'), palette: $('palette'), modes: MODES.map(m => m.nom), change: () => { verifierProgramme(); enregistrer(); } });
function verifierProgramme() {
  let faux = '';
  try { traduit = traduire(enCours().blocs, modele); } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    traduit = { etapes: [], ms: 0 }; faux = e.message;
  }
  const { etapes, ms } = traduit;
  const cm = etapes.reduce((s, e) => s + Math.abs(e.ds), 0), virages = etapes.some(e => e.ds && e.volant);
  $('progInfo').textContent = faux || (ms ? `Environ ${Math.round(ms / 1000)} s et ${enKmh(cm / 100)} m.${virages && !reg.braquage.tg && !reg.braquage.td ? ' Virages estimés : chronomètre un demi-tour dans Réglages > Mesurer le braquage.' : ''}` : 'Programme vide.');
  $('simuler').disabled = !ms; $('lancer').disabled = !ms || statut !== 'connecte';
  const points = tracer(etapes, origineProg, rayon), saut = Math.max(1, Math.ceil(points.length / 1500));
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, z] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  Object.assign(vue, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(45, Math.hypot(x1 - x0, z1 - z0) * .85 + 12) });
  // Plus la vue est large, plus les pointillés sont gros.
  const m = new THREE.Matrix4(), k = Math.max(1, vue.r / 130);
  let n = 0;
  for (let i = 0; i < points.length; i += saut) pointilles.setMatrixAt(n++, m.makeScale(k, 1, k).setPosition(points[i][0], 0, points[i][1]));
  pointilles.count = n; pointilles.instanceMatrix.needsUpdate = true;
}
function listerProgrammes() {
  $('progs').replaceChildren(...reg.prog.liste.map((p, i) => new Option(p.nom || 'Sans nom', i)));
  $('progs').value = reg.prog.actif; $('progNom').value = enCours().nom;
  $('progOter').textContent = 'Supprimer';
}
function choisirProgramme(i) { reg.prog.actif = i; listerProgrammes(); editeur.charger(enCours().blocs); verifierProgramme(); }
$('progs').onchange = e => { choisirProgramme(+e.target.value); enregistrer(); };
$('progNom').oninput = e => { enCours().nom = e.target.value; $('progs').options[reg.prog.actif].text = e.target.value || 'Sans nom'; enregistrer(); };
$('progNeuf').onclick = () => {
  reg.prog.liste.push({ nom: `Programme ${reg.prog.liste.length + 1}`, blocs: [] });
  choisirProgramme(reg.prog.liste.length - 1); enregistrer(); $('progNom').select();
};
$('progOter').onclick = e => {               // un second clic confirme
  const b = e.currentTarget;
  if (b.textContent === 'Supprimer') { b.textContent = 'Vraiment ?'; setTimeout(() => { b.textContent = 'Supprimer'; }, 2500); return; }
  reg.prog.liste.splice(reg.prog.actif, 1);
  if (!reg.prog.liste.length) reg.prog.liste.push({ nom: 'Programme 1', blocs: [] });
  choisirProgramme(Math.max(0, reg.prog.actif - 1)); enregistrer();
};

function deplacer(ds, volant) {
  const tourne = volant ? -volant * ds / rayon(volant) : 0;
  position.x += Math.sin(cap + tourne / 2) * ds; position.z += Math.cos(cap + tourne / 2) * ds;
  cap += tourne;
}
function lancerProgramme(reel) {
  if (reel && statut !== 'connecte') return;
  toutLacher(); verifierProgramme();
  if (!traduit.etapes.length) return;
  position.set(origineProg.x, 0, origineProg.z); cap = origineProg.cap; vitesse = gaz = 0;
  prog = { i: -1, reel, pousse: false };
  $('simuler').disabled = reel; $('lancer').disabled = !reel;
  $(reel ? 'lancer' : 'simuler').textContent = 'Arrêter';
  editeur.verrouiller(true);
  $('progInfo').textContent = reel ? 'La voiture roule. Espace arrête tout.' : 'Simulation. Espace arrête tout.';
  etapeSuivante();
}
function etapeSuivante() {
  if (prog.e) deplacer(prog.e.ds * (1 - prog.fait), prog.e.volant);     // termine pile au bon endroit
  const e = traduit.etapes[++prog.i];
  if (!e) return arreterProgramme('Terminé.');
  Object.assign(prog, { e, t0: performance.now(), fait: 0, pousse: true });
  editeur.surligner(e.bloc);
  const transmettre = () => { if (prog.reel) envoyer(commande()); };
  transmettre();
  prog.minuterie = setTimeout(() => {
    if (!e.roue) return etapeSuivante();
    prog.pousse = false; transmettre();
    prog.minuterie = setTimeout(etapeSuivante, e.roue);
  }, e.ms);
}
function suivreProgramme(dt) {
  const { e } = prog, u = borner((performance.now() - prog.t0) / (e.ms + e.roue), 0, 1);
  const fait = u * u * (3 - 2 * u), ds = e.ds * (fait - prog.fait);
  prog.fait = fait; deplacer(ds, e.volant);
  vitesse = ds / dt; gaz = prog.pousse ? e.cran / CRANS : 0; freine = !prog.pousse;
  direction = vers(direction, e.volant, dt * 7);
  roulis = tangage = 0;
}
function arreterProgramme(message = 'Arrêté.') {
  if (!prog) return;
  clearTimeout(prog.minuterie);
  const { reel } = prog;
  prog = null; gaz = vitesse = direction = 0;
  if (reel) envoyer(commande());
  $('simuler').textContent = 'Simuler'; $('lancer').textContent = 'Lancer sur la voiture';
  $('simuler').disabled = false; $('lancer').disabled = statut !== 'connecte';
  editeur.verrouiller(false); editeur.surligner(null);
  $('progInfo').textContent = message;
}
for (const [id, reel] of [['simuler', false], ['lancer', true]]) $(id).onclick = e => {
  e.currentTarget.blur();
  if (prog) arreterProgramme(); else lancerProgramme(reel);
};
function fermerAtelier() { if (aLAtelier) $('ouvrirAtelier').click(); }
$('ouvrirAtelier').onclick = e => {
  e.currentTarget.blur();
  if (!aLAtelier) fermerGarage();
  toutLacher();
  aLAtelier = !aLAtelier;
  if (aLAtelier) { gaz = vitesse = direction = 0; origineProg = { x: position.x, z: position.z, cap }; choisirProgramme(reg.prog.actif); }
  document.body.classList.toggle('atelier', aLAtelier);
  $('atelier').hidden = !aLAtelier; pointilles.visible = aLAtelier; $('reglages').hidden = true;
  $('ouvrirAtelier').textContent = aLAtelier ? 'Retour à la piste' : 'Programmer';
  $('ouvrirAtelier').setAttribute('aria-expanded', aLAtelier);
  scene.fog = aLAtelier ? null : brume;
  ajuster();
};

function fermerGarage() { if (auGarage) $('ouvrirGarage').click(); }
$('ouvrirGarage').onclick = () => {
  if (!auGarage) fermerAtelier();
  auGarage = !auGarage;
  toutLacher();
  document.body.classList.toggle('garage', auGarage);
  $('garage').hidden = !auGarage;
  $('reglages').hidden = true;
  $('ouvrirGarage').textContent = auGarage ? 'Retour à la piste' : 'Garage';
  $('ouvrirGarage').setAttribute('aria-expanded', auGarage);
  $('ouvrirGarage').blur();
  tour = cap + .75;
  afficherGarage();
};

function placerCamera(dt) {
  if (auGarage) {
    // La caméra tourne autour de la voiture, décalée pour laisser la place au panneau.
    tour += dt * .25;
    const r = camera.aspect < 1.2 ? 52 : 38, dx = Math.cos(tour) * 5.5, dz = -Math.sin(tour) * 5.5;
    voulu.set(position.x + Math.sin(tour) * r - dx, 15, position.z + Math.cos(tour) * r - dz);
    cibleR.set(position.x - dx, 2, position.z - dz);
    const k = 1 - Math.exp(-dt * 5);
    camera.position.lerp(voulu, k); regard.lerp(cibleR, k); camera.lookAt(regard);
    return;
  }
  if (aLAtelier) {
    // Vue d'ensemble : tout le trajet tient à l'écran, à droite du panneau.
    const c = origineProg.cap, r = vue.r / Math.min(1, (innerWidth - 416) / innerHeight), k = 1 - Math.exp(-dt * 4);
    voulu.set(vue.x - Math.sin(c) * r * .95, r * 1.25, vue.z - Math.cos(c) * r * .95); cibleR.set(vue.x, 0, vue.z);
    camera.position.lerp(voulu, k); regard.lerp(cibleR, k); camera.lookAt(regard); pret = false;
    return;
  }
  // La caméra suit avec du retard : on voit bien la voiture pivoter.
  capCam += (cap - capCam) * (1 - Math.exp(-dt * 2.2));
  const s = Math.sin(capCam), c = Math.cos(capCam);
  const etroit = camera.aspect < 1 ? 1.5 : 1;
  const [recul, haut, cote, loin] = [[40, 21, 13, 9], [1, 105, 0, 0], [-38, 14, 20, 0]][camera_];
  voulu.set(position.x - s * recul * etroit + c * cote, haut * etroit, position.z - c * recul * etroit - s * cote);
  cibleR.set(position.x + s * loin, 0, position.z + c * loin);
  const k = pret ? 1 - Math.exp(-dt * 9) : 1;
  camera.position.lerp(voulu, k); regard.lerp(cibleR, k); pret = true;
  camera.lookAt(regard);
}
function ajuster() {
  const l = innerWidth, h = innerHeight;
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.setSize(l, h, false);
  camera.aspect = l / h;
  if (aLAtelier) camera.setViewOffset(l, h, -208, 0, l, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', ajuster); ajuster();

function pas(dt) {
  conduire(dt);
  if (position.length() > 1100 && !aLAtelier) recentrer();
  voiture.racine.position.copy(position);
  voiture.racine.position.y = Math.abs(position.x) < 260 && Math.abs(position.z) < 170 ? 0 : -.4;
  voiture.racine.rotation.y = cap;
  voiture.animer({ angle: auGarage ? .35 : -direction * angleMax(direction), avance: vitesse * dt, roulis, tangage, phares, freine });
  soleil.position.set(position.x + 50, 110, position.z - 45);
  soleil.target.position.copy(position);
  placerCamera(dt);
  $('vitesse').textContent = enKmh(Math.abs(vitesse) / 27.78);
  $('gaz').style.transform = `scaleX(${Math.abs(gaz)})`;
}
let avantT = performance.now();
rendu.setAnimationLoop(t => {
  const dt = borner((t - avantT) / 1000, .001, .05); avantT = t;
  pas(dt);
  rendu.render(scene, camera);
});

/* ---------- Démarrage ---------- */
function recevoirDonnees(lues) {
  if (lues) {
    reg = { ...reg, ...lues, braquage: { ...reg.braquage, ...lues.braquage }, skin: { ...reg.skin, ...lues.skin } };
    const liste = Array.isArray(lues.prog?.liste) ? lues.prog.liste.map(p => ({ nom: String(p?.nom ?? '').slice(0, 40), blocs: nettoyer(p?.blocs) })) : [];
    reg.prog = liste.length ? { liste, actif: liste[lues.prog.actif] ? lues.prog.actif : 0 } : structuredClone(ORIGINE.prog);
    if (!Array.isArray(reg.max) || reg.max.length !== 4) reg.max = [...ORIGINE.max];
    if (!CARROSSERIES[reg.skin.modele]) reg.skin.modele = 'gt';
    if (!PALETTES[reg.skin.palette]) reg.skin.palette = 'jaune';
  }
  for (const id of ['empattement', 'g', 'd']) $('br_' + id).value = reg.braquage[id];
  remplir.forEach(f => f());
  afficherReglages(); afficherBraquage(); changerSkin({});
}
demarrer({ etat: afficherStatut, journal: m => noter(m.ligne), fiche: m => { $('fiche').textContent = m.texte; }, donnees: m => recevoirDonnees(m.donnees) });
