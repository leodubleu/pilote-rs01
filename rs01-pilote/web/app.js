import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { creerVoiture } from './voiture.js';
import { creerDecor } from './decor.js';

const $ = id => document.getElementById(id);
const borner = (v, a, b) => Math.min(b, Math.max(a, v));
const VMAX = 3.8;                 // km/h, vitesse de pointe annoncée du modèle
const EMPATTEMENT = 13.2;         // cm

/* ---------- Réglages, gardés dans ce navigateur ---------- */
const MODES = [
  { nom: 'Débutant', max: 35 }, { nom: 'Ville', max: 55 },
  { nom: 'Sport', max: 75 }, { nom: 'Course', max: 100 },
];
const ORIGINE = { mode: 1, max: MODES.map(m => m.max), trim: 0, invGaz: false, invDir: false };
let reg = structuredClone(ORIGINE);
try {
  const lu = JSON.parse(localStorage.getItem('rs01'));
  if (lu && Array.isArray(lu.max) && lu.max.length === 4) reg = { ...reg, ...lu };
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
  l.innerHTML = `Vitesse max ${m.nom} <output></output><input type="range" min="15" max="100" step="5">`;
  l.querySelector('input').oninput = e => { reg.max[i] = +e.target.value; afficherReglages(); };
  $('limites').append(l);
});
function choisirMode(i) { reg.mode = i; afficherReglages(); }
function afficherReglages() {
  [...$('modes').children].forEach((b, i) => {
    b.setAttribute('aria-checked', i === reg.mode);
    b.querySelector('small').textContent = `${reg.max[i]} %`;
  });
  [...$('limites').children].forEach((l, i) => {
    l.querySelector('input').value = reg.max[i];
    l.querySelector('output').textContent = `${reg.max[i]} %`;
  });
  $('limite').style.left = `${reg.max[reg.mode]}%`;
  $('trim').value = reg.trim;
  $('trimVal').textContent = reg.trim ? `${Math.abs(reg.trim)} % ${reg.trim < 0 ? 'à gauche' : 'à droite'}` : 'aucune';
  $('invGaz').checked = reg.invGaz; $('invDir').checked = reg.invDir;
  garder();
}
$('trim').oninput = e => { reg.trim = +e.target.value; afficherReglages(); };
$('invGaz').onchange = e => { reg.invGaz = e.target.checked; garder(); };
$('invDir').onchange = e => { reg.invDir = e.target.checked; garder(); };
$('defaut').onclick = () => { reg = structuredClone(ORIGINE); afficherReglages(); };
$('ouvrirReglages').onclick = () => {
  const r = $('reglages'); r.hidden = !r.hidden;
  $('ouvrirReglages').setAttribute('aria-expanded', !r.hidden);
};
afficherReglages();

// Rend les flèches à la conduite dès qu'un curseur est relâché à la souris.
$('reglages').addEventListener('pointerup', e => e.target.type === 'range' && e.target.blur());

/* ---------- Clavier et boutons ---------- */
// Par position physique : ZQSD sur un clavier AZERTY, WASD sur un QWERTY.
const CODES = { KeyW: 'haut', KeyA: 'gauche', KeyS: 'bas', KeyD: 'droite', ArrowUp: 'haut', ArrowLeft: 'gauche', ArrowDown: 'bas', ArrowRight: 'droite' };
const appuis = { haut: new Set(), bas: new Set(), gauche: new Set(), droite: new Set() };
let phares = false, camera_ = 0, frein = false;
const touches = Object.fromEntries([...document.querySelectorAll('#touches button')].map(b => [b.dataset.t, b]));
const montrer = () => { for (const t in appuis) touches[t].classList.toggle('actif', appuis[t].size > 0); };
function toutLacher() { for (const s of Object.values(appuis)) s.clear(); frein = false; montrer(); }

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return toutLacher();   // macOS perd les relâchements avec Cmd
  const reglette = e.target.type === 'range' && e.code.startsWith('Arrow');
  const t = CODES[e.code];
  if (t && !reglette) { appuis[t].add(e.code); montrer(); e.preventDefault(); return; }
  if (e.code === 'Space' && e.target.type !== 'checkbox') { frein = true; e.preventDefault(); return; }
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
  statut = e.statut;
  const textes = {
    absent: 'Le programme sur le PC ne répond pas : relance python3 lancer.py',
    deconnecte: 'Voiture non connectée : tu conduis en simulation',
    recherche: 'Recherche de la voiture… garde-la allumée, tout près du PC',
    connecte: `${e.voiture} connectée${e.radio === 'démo' ? ' (voiture simulée)' : ''}`,
    erreur: e.message,
  };
  $('statut').textContent = textes[statut];
  $('statut').className = statut === 'absent' ? 'erreur' : statut;
  $('connexion').textContent = { connecte: 'Déconnecter', recherche: 'Annuler', erreur: 'Réessayer' }[statut] || 'Connecter la voiture';
  $('connexion').disabled = statut === 'absent';
}
function relier() {
  ws = new WebSocket(`ws://${location.host}/ws`);
  ws.onmessage = e => afficherStatut(JSON.parse(e.data));
  ws.onclose = () => { afficherStatut({ statut: 'absent' }); setTimeout(relier, 1500); };
}
relier();
const envoyer = o => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
$('connexion').onclick = e => {
  e.currentTarget.blur();
  envoyer({ type: statut === 'connecte' || statut === 'recherche' ? 'deconnecter' : 'connecter' });
};

/* ---------- Conduite ---------- */
let gaz = 0, direction = 0, vitesse = 0, cap = 0, roulis = 0, tangage = 0, freine = false;
const position = new THREE.Vector3();
const vers = (v, cible, pas) => v + borner(cible - v, -pas, pas);

function conduire(dt) {
  const max = reg.max[reg.mode] / 100;
  const y = frein ? 0 : (appuis.haut.size > 0) - (appuis.bas.size > 0);
  const x = (appuis.droite.size > 0) - (appuis.gauche.size > 0);
  // Montée des gaz progressive, coupure immédiate.
  gaz = y === 0 || y * gaz < 0 ? 0 : borner(vers(gaz, y * max, dt * 2.6), -max, max);
  direction = vers(direction, x, dt * 7);

  const cible = gaz * VMAX * 27.78;                       // cm/s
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
  const pas = v => Math.round(v * 20) / 20;
  const d = borner(direction + reg.trim / 100, -1, 1);
  return { type: 'cmd', g: pas(reg.invGaz ? -gaz : gaz), d: pas(reg.invDir ? -d : d), av: phares, ar: phares };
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
