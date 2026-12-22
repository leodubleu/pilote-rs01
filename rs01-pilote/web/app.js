import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { creerVoiture } from './voiture.js';
import { creerDecor } from './decor.js';

const $ = id => document.getElementById(id);
const borner = (v, a, b) => Math.min(b, Math.max(a, v));
const VMAX = 3.8;                 // km/h, vitesse de pointe annoncée, tant qu'on n'a pas mesuré
const CRANS = 7;                  // la voiture ne connaît que 7 vitesses et 7 angles
const PREMIER = 4;                // en dessous, le moteur n'a pas la force de la faire bouger
const EMPATTEMENT = 13.2;         // cm

/* ---------- Réglages, gardés dans ce navigateur ---------- */
const MODES = [
  { nom: 'Débutant', max: 4 }, { nom: 'Ville', max: 5 },
  { nom: 'Sport', max: 6 }, { nom: 'Course', max: 7 },
];
const ORIGINE = { mode: 1, max: MODES.map(m => m.max), trim: 0, invGaz: false, invDir: false, mesures: {}, version: 2 };
let reg = structuredClone(ORIGINE);
try {
  const lu = JSON.parse(localStorage.getItem('rs01'));
  if (lu && Array.isArray(lu.max) && lu.max.length === 4) {
    if (lu.version !== 2) {           // avant, les modes utilisaient des crans trop faibles
      delete lu.max;
      if (!lu.mesures) lu.trim = 0;
    }
    reg = { ...reg, ...lu, version: 2 };
  }
} catch { /* stockage indisponible */ }
const garder = () => { try { localStorage.setItem('rs01', JSON.stringify(reg)); } catch { /* idem */ } };

MODES.forEach((m, i) => {
  const b = document.createElement('button');
  b.setAttribute('role', 'radio');
  b.innerHTML = `${m.nom}<small></small>`;
  b.onclick = () => choisirMode(i);
  $('modes').append(b);
  const l = document.createElement('label');
  l.className = 'ligne';
  l.innerHTML = `Vitesse max ${m.nom} <output></output><input type="range" min="${PREMIER}" max="7" step="1">`;
  l.querySelector('input').oninput = e => { reg.max[i] = +e.target.value; afficherReglages(); };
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
function choisirMode(i) { reg.mode = i; afficherReglages(); }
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
  garder();
}
$('trim').oninput = e => { reg.trim = +e.target.value; afficherReglages(); };
$('invGaz').onchange = e => { reg.invGaz = e.target.checked; garder(); };
$('invDir').onchange = e => { reg.invDir = e.target.checked; garder(); };
$('defaut').onclick = () => { reg = { ...structuredClone(ORIGINE), mesures: reg.mesures }; afficherReglages(); };
$('ouvrirReglages').onclick = () => {
  const r = $('reglages'); r.hidden = !r.hidden;
  $('ouvrirReglages').setAttribute('aria-expanded', !r.hidden);
};
$('ouvrirJournal').onclick = e => {
  const j = $('journal'); j.hidden = !j.hidden;
  e.currentTarget.setAttribute('aria-expanded', !j.hidden);
  $('lignes').scrollTop = $('lignes').scrollHeight;
  e.currentTarget.blur();
};
$('copierJournal').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText($('lignes').textContent); b.textContent = 'Copié'; }
  catch { b.textContent = 'Copie refusée : sélectionne le texte'; }
  setTimeout(() => { b.textContent = 'Copier le journal'; }, 2000);
};
afficherReglages();

// Rend les flèches à la conduite dès qu'un curseur est relâché à la souris.
$('reglages').addEventListener('pointerup', e => e.target.type === 'range' && e.target.blur());

/* ---------- Mesure des vitesses ---------- */
let test = null;                  // { cran, roule, minuteries }
function arreterTest() {
  if (!test) return;
  test.minuteries.forEach(clearTimeout);
  test = null;
  $('consigne').textContent = 'Essai arrêté.';
}
function lancerTest(cran, secondes) {
  arreterTest();
  const t = test = { cran, roule: false, minuteries: [] };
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
      montrerMesure(); afficherReglages();
      envoyer({ type: 'mesures', mesures: reg.mesures });
    };
  });
  tr.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { b.blur(); lancerTest(n, i + 1); }; });
  remplir[remplir.length - 1]();
  $('mesures').append(tr);
}
// Le fichier mesures.json fait foi ; s'il est vide, on y verse ce que la page avait gardé.
function recevoirMesures(lues) {
  if (Object.keys(lues).length) {
    reg.mesures = lues;
    remplir.forEach(f => f());
    afficherReglages();
  } else if (Object.keys(reg.mesures).length) envoyer({ type: 'mesures', mesures: reg.mesures });
}

/* ---------- Clavier et boutons ---------- */
// Par position physique : ZQSD sur un clavier AZERTY, WASD sur un QWERTY.
const CODES = { KeyW: 'haut', KeyA: 'gauche', KeyS: 'bas', KeyD: 'droite', ArrowUp: 'haut', ArrowLeft: 'gauche', ArrowDown: 'bas', ArrowRight: 'droite' };
const appuis = { haut: new Set(), bas: new Set(), gauche: new Set(), droite: new Set() };
let phares = false, camera_ = 0, frein = false;
const touches = Object.fromEntries([...document.querySelectorAll('#touches button')].map(b => [b.dataset.t, b]));
const montrer = () => { for (const t in appuis) touches[t].classList.toggle('actif', appuis[t].size > 0); };
function toutLacher() {
  arreterTest();
  for (const s of Object.values(appuis)) s.clear(); frein = false; montrer(); }

addEventListener('keydown', e => {
  if (e.code === 'Escape') arreterTest();
  if (e.target.type === 'number') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return toutLacher();   // macOS perd les relâchements avec Cmd
  const reglette = e.target.type === 'range' && e.code.startsWith('Arrow');
  const t = CODES[e.code];
  if (t && !reglette) { appuis[t].add(e.code); montrer(); e.preventDefault(); return; }
  if (e.code === 'Space' && e.target.type !== 'checkbox') { arreterTest(); frein = true; e.preventDefault(); return; }
  if (e.repeat) return;
  const chiffre = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (chiffre) choisirMode(chiffre[1] - 1);
  else if (e.code === 'KeyL') phares = !phares;
  else if (e.code === 'KeyC') camera_ = (camera_ + 1) % 3;
  else if (e.code === 'KeyR') recentrer();
});
addEventListener('keyup', e => {
  const t = CODES[e.code];
  if (t) { appuis[t].delete(e.code); montrer(); }
  if (e.code === 'Space') { frein = false; if (e.target.type !== 'checkbox') e.preventDefault(); }
});
addEventListener('blur', toutLacher);
document.addEventListener('visibilitychange', () => document.hidden && toutLacher());
for (const [t, b] of Object.entries(touches)) {
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); appuis[t].add('doigt'); montrer(); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { appuis[t].delete('doigt'); montrer(); };
}

/* ---------- Liaison avec le programme local ---------- */
let ws = null, statut = 'absent';
function afficherStatut(e) {
  statut = e.demo && e.statut !== 'erreur' ? 'demo' : e.statut;
  const textes = {
    absent: 'Le programme sur le PC ne répond pas : relance python3 lancer.py',
    deconnecte: 'Voiture non connectée : tu conduis en simulation',
    recherche: 'Recherche de la voiture… garde-la allumée, tout près du PC',
    demo: "Mode démo : le Bluetooth n'est pas utilisé, la vraie voiture ne bougera pas",
    connecte: e.message || `${e.voiture} connectée`,
    erreur: e.message,
  };
  $('statut').textContent = textes[statut];
  $('statut').className = statut === 'absent' ? 'erreur' : statut;
  $('connexion').textContent = { demo: 'Passer au vrai Bluetooth', connecte: 'Déconnecter', recherche: 'Annuler',  erreur: 'Réessayer' }[statut] || 'Connecter la voiture';
  $('connexion').disabled = statut === 'absent';
  if (statut !== 'connecte') arreterTest();
  for (const b of document.querySelectorAll('#mesures button')) b.disabled = statut !== 'connecte';
}
function relier() {
  ws = new WebSocket(`ws://${location.host}/ws`);
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type === 'etat') return afficherStatut(m);
    if (m.type === 'mesures') return recevoirMesures(m.mesures);
    const l = $('lignes'), enBas = l.scrollHeight - l.scrollTop - l.clientHeight < 30;
    if (m.debut) l.textContent = '';
    l.append(m.lignes.map(x => x + '\n').join(''));
    while (l.childNodes.length > 400) l.firstChild.remove();
    if (enBas) l.scrollTop = l.scrollHeight;
  };
  ws.onclose = () => { afficherStatut({ statut: 'absent' }); setTimeout(relier, 1500); };
}
relier();
const envoyer = o => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
$('connexion').onclick = e => {
  e.currentTarget.blur();
  envoyer({ type: statut === 'demo' ? 'reel' : ['connecte', 'recherche'].includes(statut) ? 'deconnecter' : 'connecter' });
};

/* ---------- Conduite ---------- */
let gaz = 0, direction = 0, vitesse = 0, cap = 0, roulis = 0, tangage = 0, freine = false;
const position = new THREE.Vector3();
const vers = (v, cible, pas) => v + borner(cible - v, -pas, pas);

function conduire(dt) {
  const max = reg.max[reg.mode] / CRANS;
  const y = frein ? 0 : (appuis.haut.size > 0) - (appuis.bas.size > 0);
  const x = (appuis.droite.size > 0) - (appuis.gauche.size > 0);
  // Montée des gaz progressive, coupure immédiate.
  gaz = test ? (test.roule ? test.cran / CRANS : 0)
    : y === 0 || y * gaz < 0 ? 0 : borner(vers(Math.abs(gaz) < PREMIER / CRANS ? y * PREMIER / CRANS : gaz, y * max, dt * 1.6), -max, max);
  direction = vers(direction, x, dt * 7);

  const cible = Math.sign(gaz) * kmh(Math.abs(gaz) * CRANS) * 27.78;     // cm/s
  const avant = vitesse;
  freine = (gaz === 0 && Math.abs(vitesse) > 4) || frein;
  vitesse += (cible - vitesse) * (1 - Math.exp(-dt * (frein ? 11 : gaz ? 5 : 3.5)));
  if (!gaz && Math.abs(vitesse) < .3) vitesse = 0;
  const tourne = vitesse / EMPATTEMENT * Math.tan(-direction * .4);
  cap += tourne * dt;
  position.x += Math.sin(cap) * vitesse * dt;
  position.z += Math.cos(cap) * vitesse * dt;

  const accel = (vitesse - avant) / dt;
  const k = 1 - Math.exp(-dt * 9);
  roulis += (borner(tourne * vitesse * .00028, -.09, .09) - roulis) * k;
  tangage += (borner(-accel * .00016, -.045, .045) - tangage) * k;
}
function commande() {
  const pas = v => Math.round(v * CRANS) / CRANS;
  const d = borner((test ? 0 : direction) + reg.trim / CRANS, -1, 1);
  const g = test ? (test.roule ? test.cran / CRANS : 0) : gaz;     // l'essai n'attend pas l'image suivante
  return { type: 'cmd', g: pas(reg.invGaz ? -g : g), d: pas(reg.invDir ? -d : d), av: phares, ar: phares, actif: Object.values(appuis).some(s => s.size) };
}
setInterval(() => { if (statut === 'connecte') envoyer(commande()); }, 50);

/* ---------- Scène ---------- */
const rendu = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true });
rendu.shadowMap.enabled = true;
rendu.toneMapping = THREE.ACESFilmicToneMapping;
rendu.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe4d8c4);
scene.fog = new THREE.Fog(0xe4d8c4, 260, 900);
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
const voiture = creerVoiture();
scene.add(voiture.racine);
const camera = new THREE.PerspectiveCamera(42, 1, 1, 2500);
const regard = new THREE.Vector3(), voulu = new THREE.Vector3(), cibleR = new THREE.Vector3();
let capCam = 0, pret = false;

function recentrer() {
  position.set(decor.depart.x, 0, decor.depart.z);
  cap = capCam = decor.depart.cap; vitesse = 0; pret = false;
}
recentrer();

function placerCamera(dt) {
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
  camera.aspect = l / h; camera.updateProjectionMatrix();
}
addEventListener('resize', ajuster); ajuster();

function pas(dt) {
  conduire(dt);
  if (position.length() > 1100) recentrer();
  voiture.racine.position.copy(position);
  voiture.racine.position.y = Math.abs(position.x) < 260 && Math.abs(position.z) < 170 ? 0 : -.4;
  voiture.racine.rotation.y = cap;
  voiture.animer({ direction, avance: vitesse * dt, roulis, tangage, phares, freine });
  soleil.position.set(position.x + 50, 110, position.z - 45);
  soleil.target.position.copy(position);
  placerCamera(dt);
  $('vitesse').textContent = (Math.abs(vitesse) / 27.78).toFixed(1).replace('.', ',');
  $('gaz').style.transform = `scaleX(${Math.abs(gaz)})`;
}
let avantT = performance.now();
rendu.setAnimationLoop(t => {
  const dt = borner((t - avantT) / 1000, .001, .05); avantT = t;
  pas(dt);
  rendu.render(scene, camera);
});
