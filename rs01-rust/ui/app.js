import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { creerVoiture } from './voiture.js';
import { batir, CARTES, repousser, vueLibre } from './cartes.js';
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
  carte: 'circuit', debug: { infos: false, zones: false },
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
$('defaut').onclick = () => { reg = { ...structuredClone(ORIGINE), mesures: reg.mesures, braquage: reg.braquage, skin: reg.skin, prog: reg.prog, carte: reg.carte, debug: reg.debug }; afficherReglages(); enregistrer(); };
function montrerPanneau(id, oui) { $(id).classList.toggle('ouvert', oui); $(id).inert = !oui; }
function ouvrirReglages(oui) { montrerPanneau('reglages', oui); $('ouvrirReglages').setAttribute('aria-expanded', oui); }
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

/* Programme en cours : { i, e, t0, fait, pousse, minuterie, reel }. Voir « Atelier ». */
let ecran = 'menu', prog = null, traduit = { etapes: [], ms: 0 };

/* ---------- Mesure des vitesses ---------- */
let test = null;                  // { cran, volant, roule, minuteries }
function arreterTest(fini = false) {
  arreterProgramme();
  if (!test) return;
  if (fini && test.volant && test.depart && !test.manuel) {
    // Moins d'une seconde n'est pas un demi-tour : on ne retient rien.
    const s = (performance.now() - test.depart) / 1000;
    if (s > 1) { reg.braquage[test.volant < 0 ? 'tg' : 'td'] = +s.toFixed(2); afficherBraquage(); enregistrer(); }
  }
  test.minuteries.forEach(clearTimeout);
  const etaitVirage = test.volant !== 0, { manuel } = test;
  test = null;
  if (manuel) { $('dbgMsg').textContent = 'Arrêté.'; envoyer(commande()); return; }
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

/* Débogage : un ordre brut pendant une seconde, crans 1 à 3 compris. */
$('dbgEnvoyer').onclick = e => {
  e.currentTarget.blur(); arreterTest();
  const v = borner(Math.round(+$('dbgV').value || 0), -CRANS, CRANS), d = borner(Math.round(+$('dbgD').value || 0), -CRANS, CRANS);
  test = { cran: v, volant: d / CRANS, roule: true, manuel: true, minuteries: [setTimeout(arreterTest, 1000)] };
  $('dbgMsg').textContent = `Vitesse ${v}, direction ${d}…`; envoyer(commande());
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
  if (e.code === 'Escape') {
    if (test) arreterTest();
    else if ($('reglages').classList.contains('ouvert')) ouvrirReglages(false);
    else aller(ecran === 'conduite' ? 'menu' : ecran === 'menu' ? 'menu' : precedent);
    return;
  }
  if (e.target.matches?.('input[type=number], input[type=text], select, .tete')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return toutLacher();   // macOS perd les relâchements avec Cmd
  const reglette = e.target.type === 'range' && e.code.startsWith('Arrow');
  const t = CODES[e.code];
  if (t && !reglette && ecran === 'conduite') { appuis[t].add(e.code); montrer(); e.preventDefault(); return; }
  if (e.code === 'Space' && !e.target.matches?.('button, input, summary')) { arreterTest(true); frein = true; e.preventDefault(); return; }
  if (e.repeat || e.target.type === 'range') return;
  const chiffre = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (chiffre) choisirMode(chiffre[1] - 1);
  else if (e.code === 'KeyL') phares = !phares;
  else if (e.code === 'KeyC') camera_ = (camera_ + 1) % 3;
  else if (e.code === 'KeyR') recentrer();
  else if (e.code === 'KeyG') aller('garage');
  else if (e.code === 'KeyP') aller('atelier');
  else if (e.code === 'KeyM') aller('menu');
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
  for (const b of document.querySelectorAll('#mesures button, #tourG, #tourD, #dbgEnvoyer')) b.disabled = s !== 'connecte';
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

  // Reliée, la voiture en plastique fait foi : l'écran ne la contredit pas.
  if (statut !== 'connecte') heurter();

  const accel = (vitesse - avant) / dt;
  const k = 1 - Math.exp(-dt * 9);
  roulis += (borner(tourne * vitesse * .00028, -.09, .09) - roulis) * k;
  tangage += (borner(-accel * .00016, -.045, .045) - tangage) * k;
}
/* Deux disques, avant et arrière. Un choc repousse la voiture et mange la vitesse qui va vers l'obstacle. */
function heurter() {
  let choc = false;
  for (const cote of [6, -6]) {
    const p = repousser(carte.obstacles, position.x + Math.sin(cap) * cote, position.z + Math.cos(cap) * cote, 4.3);
    if (!p) continue;
    choc = true; position.x += p[0]; position.z += p[1];
    const n = Math.hypot(...p) || 1, face = -(p[0] * Math.sin(cap) + p[1] * Math.cos(cap)) / n * Math.sign(vitesse);
    if (face > 0) vitesse *= Math.max(0, 1 - face * 1.05);
  }
  return choc;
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
setInterval(() => { if (statut === 'connecte') envoyer(dernierOrdre = commande()); }, 50);
let dernierOrdre = null;

/* ---------- Scène ---------- */
const rendu = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true });
rendu.shadowMap.enabled = true;
rendu.toneMapping = THREE.ACESFilmicToneMapping;
rendu.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(rendu);
scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .38;
const soleil = new THREE.DirectionalLight(0xfff0d8, 2.1);
soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 330 });
soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .06;
scene.add(soleil, soleil.target);

await document.fonts.load('700 78px Saira').catch(() => {});
let voiture = creerVoiture(reg.skin);
scene.add(voiture.racine);
const camera = new THREE.PerspectiveCamera(42, 1, 1, 8000);
const regard = new THREE.Vector3(), voulu = new THREE.Vector3(), cibleR = new THREE.Vector3();
const suiviP = new THREE.Vector3(), suiviR = new THREE.Vector3();
let origineProg = { x: 0, z: 0, cap: 0 };
let capCam = 0, pret = false, vol = null, decal = 0, tour = 2.4;

/* ---------- Cartes ---------- */
let carte = null, zones = null;
function charger(nom, pose) {
  carte?.liberer();
  carte = batir(nom); scene.add(carte.groupe);
  scene.background = new THREE.Color(carte.ciel);
  scene.fog = new THREE.Fog(carte.ciel, ...carte.brume);
  dessinerZones(); placer(pose || carte.depart);
}
function placer({ x, z, cap: c }) {
  position.set(x, 0, z); cap = capCam = c; vitesse = 0; pret = false;
  origineProg = { x, z, cap: c };
}
function recentrer() { placer(carte.depart); if (ecran === 'atelier') verifierProgramme(); }
function dessinerZones() {
  zones?.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); zones?.removeFromParent(); zones = null;
  if (!reg.debug.zones) return;
  zones = new THREE.Group();
  const trait = new THREE.LineBasicMaterial({ color: 0xe0187a, depthTest: false, transparent: true });
  for (const o of carte.obstacles) {
    if (o.y >= 7) continue;
    const h = Math.min(o.h, 12), b = new THREE.LineSegments(new THREE.EdgesGeometry(o.r ? new THREE.CylinderGeometry(o.r, o.r, h, 16) : new THREE.BoxGeometry(o.l, h, o.p)), trait);
    b.position.set(o.x, h / 2, o.z); b.rotation.y = o.a || 0; zones.add(b);
  }
  scene.add(zones);
}

/* ---------- Garage ---------- */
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
  if (ecran === 'garage') photographier(palette);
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
const pointilles = new THREE.InstancedMesh(new THREE.CircleGeometry(.75, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 1500);
pointilles.position.y = .3; pointilles.count = 0; pointilles.frustumCulled = false; pointilles.visible = false;
scene.add(pointilles);

const JAUNE = new THREE.Color(0xffc800), ROSE = new THREE.Color(0xff2fa0);
const enCours = () => reg.prog.liste[reg.prog.actif];
const editeur = creerEditeur({ pile: $('pile'), palette: $('palette'), modes: MODES.map(m => m.nom), change: () => { verifierProgramme(); enregistrer(); } });
function verifierProgramme() {
  let faux = '';
  try { traduit = traduire(enCours().blocs, modele); } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    traduit = { etapes: [], ms: 0 }; faux = e.message;
  }
  const { etapes, ms } = traduit;
  const points = tracer(etapes, origineProg, rayon), saut = Math.max(1, Math.ceil(points.length / 1500));
  const choc = points.findIndex(([x, z]) => repousser(carte.obstacles, x, z, 5));
  const cm = etapes.reduce((s, e) => s + Math.abs(e.ds), 0), virages = etapes.some(e => e.ds && e.volant);
  $('progInfo').textContent = faux || (ms ? `Environ ${Math.round(ms / 1000)} s et ${enKmh(cm / 100)} m.${choc >= 0 ? ' Le trajet touche un obstacle, en rose.' : ''}${virages && !reg.braquage.tg && !reg.braquage.td ? ' Virages estimés : chronomètre un demi-tour dans Réglages > Mesurer le braquage.' : ''}` : 'Programme vide.');
  $('simuler').disabled = !ms; $('lancer').disabled = !ms || statut !== 'connecte';
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, z] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  Object.assign(vue, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(45, Math.hypot(x1 - x0, z1 - z0) * .85 + 12) });
  // Plus la vue est large, plus les pointillés sont gros.
  const m = new THREE.Matrix4(), k = Math.max(1, vue.r / 130);
  let n = 0;
  for (let i = 0; i < points.length; i += saut) {
    pointilles.setColorAt(n, choc >= 0 && i >= choc ? ROSE : JAUNE);
    pointilles.setMatrixAt(n++, m.makeScale(k, 1, k).setPosition(points[i][0], 0, points[i][1]));
  }
  if (pointilles.instanceColor) pointilles.instanceColor.needsUpdate = true;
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
  if (!prog.reel && heurter()) return arreterProgramme('Choc : la voiture a touché un obstacle.');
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

/* ---------- Écrans : menu, conduite, garage, atelier ----------
   Dans un même lieu la caméra vole d'un point à l'autre ; d'un lieu à l'autre, un voile passe. */
const DECALAGE = { menu: 196, garage: 176, atelier: 208, conduite: 0 };
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const attendre = ms => new Promise(f => setTimeout(f, calme.matches ? 0 : ms));
let precedent = 'menu', voyage = false, poseAvant = null;

async function changerLieu(nom, pose, pendant) {
  $('voile').classList.add('ouvert'); await attendre(240);
  charger(nom, pose); pendant?.(); vol = null; decal = visee();
  await new Promise(f => setTimeout(f, 60));                    // une image sous le voile, le temps de tout préparer
  $('voile').classList.remove('ouvert');
}
const visee = () => Math.min(DECALAGE[ecran], innerWidth * .23);
function afficherEcran() {
  document.body.dataset.ecran = ecran;
  montrerPanneau('menu', ecran === 'menu'); montrerPanneau('garage', ecran === 'garage');
  montrerPanneau('atelier', ecran === 'atelier'); montrerPanneau('tableau', ecran === 'conduite');
  for (const b of document.querySelectorAll('header [data-aller]')) b.setAttribute('aria-pressed', b.dataset.aller === ecran);
  pointilles.visible = ecran === 'atelier';
  scene.fog = ecran === 'atelier' ? null : new THREE.Fog(carte.ciel, ...carte.brume);
  if (ecran === 'garage') afficherGarage();
  if (ecran === 'atelier') { origineProg = { x: position.x, z: position.z, cap }; choisirProgramme(reg.prog.actif); }
  if (ecran === 'menu') tour = cap + .7;
}
async function aller(vers) {
  if (vers === ecran || voyage) return;
  voyage = true;
  document.activeElement?.blur?.(); toutLacher(); ouvrirReglages(false);
  gaz = vitesse = direction = 0;
  if (ecran === 'menu' || ecran === 'conduite') precedent = ecran;
  const quitteGarage = ecran === 'garage';
  if (vers === 'garage') poseAvant = { x: position.x, z: position.z, cap };
  const basculer = () => { ecran = vers; afficherEcran(); };
  if (vers === 'garage' || quitteGarage) await changerLieu(vers === 'garage' ? 'garage' : reg.carte, vers === 'garage' ? null : poseAvant, basculer);
  else {
    if (!calme.matches) vol = { t: 0, p: camera.position.clone(), r: regard.clone() };
    pret = false; capCam = cap; basculer();
  }
  voyage = false;
}
async function choisirCarte(nom) {
  if (nom === reg.carte || voyage) return;
  voyage = true; reg.carte = nom; afficherCartes(); enregistrer(); toutLacher();
  await changerLieu(nom, null, () => { tour = cap + .7; });
  voyage = false;
}
function afficherCartes() { for (const b of $('cartes').children) b.setAttribute('aria-checked', b.dataset.c === reg.carte); }
for (const [c, { nom, texte }] of Object.entries(CARTES)) {
  const b = document.createElement('button');
  b.dataset.c = c; b.setAttribute('role', 'radio');
  b.innerHTML = `<img alt="" src="vignettes/${c}.jpg" width="112" height="70"><span>${nom}<small>${texte}</small></span>`;
  b.onclick = () => choisirCarte(c);
  $('cartes').append(b);
}
for (const b of document.querySelectorAll('[data-aller]')) b.onclick = () => aller(b.dataset.aller);
// Au garage, on fait tourner le plateau à la souris.
let prisePlateau = null;
$('scene').onpointerdown = e => { if (ecran === 'garage') { prisePlateau = e.clientX; $('scene').setPointerCapture(e.pointerId); } };
$('scene').onpointermove = e => { if (prisePlateau !== null) { cap += (e.clientX - prisePlateau) * .009; prisePlateau = e.clientX; } };
$('scene').onpointerup = $('scene').onpointercancel = () => { prisePlateau = null; };

function placerCamera(dt) {
  let raideur = 5;
  if (ecran === 'garage') {
    if (prisePlateau === null && !calme.matches) cap += dt * .3;
    const r = Math.max(1, 1.25 / camera.aspect); voulu.set(0, 19 * r, 55 * r); cibleR.set(0, 8, 0);
  } else if (ecran === 'menu') {
    if (!calme.matches) tour += dt * .1;
    const r = 44 * Math.max(1, 1.2 / camera.aspect), x = position.x + Math.sin(tour) * r, z = position.z + Math.cos(tour) * r;
    const t = Math.max(.45, vueLibre(carte.obstacles, position.x, position.z, x, z, 14));
    voulu.set(position.x + Math.sin(tour) * r * t, 14 + (1 - t) * 20, position.z + Math.cos(tour) * r * t); cibleR.set(position.x, 3, position.z);
    raideur = 2.5;
  } else if (ecran === 'atelier') {
    // Vue d'ensemble, presque d'en haut pour voir par-dessus les murs.
    const c = origineProg.cap, r = vue.r / Math.min(1, (innerWidth - 416) / innerHeight);
    voulu.set(vue.x - Math.sin(c) * r * .6, Math.max(125, r * 1.45), vue.z - Math.cos(c) * r * .6); cibleR.set(vue.x, 0, vue.z);
    raideur = 4;
  } else {
    // La caméra suit avec du retard : on voit bien la voiture pivoter.
    capCam += (cap - capCam) * (1 - Math.exp(-dt * 2.2));
    const s = Math.sin(capCam), c = Math.cos(capCam), etroit = camera.aspect < 1 ? 1.5 : 1;
    const [recul, haut, cote, loin] = [[40, carte.vue[0], 13, carte.vue[1]], [1, 105, 0, 0], [-38, 14, 20, 0]][camera_];
    const dx = -s * recul * etroit + c * cote, dz = -c * recul * etroit - s * cote;
    // Un mur ou un meuble derrière : on se rapproche et on monte un peu.
    const t = camera_ === 1 ? 1 : Math.max(.35, vueLibre(carte.obstacles, position.x, position.z, position.x + dx, position.z + dz, haut));
    voulu.set(position.x + dx * t, haut * etroit + (1 - t) * 16, position.z + dz * t);
    cibleR.set(position.x + s * loin * t, 0, position.z + c * loin * t);
    raideur = 9;
  }
  const k = pret ? 1 - Math.exp(-dt * raideur) : 1;
  suiviP.lerp(voulu, k); suiviR.lerp(cibleR, k); pret = true;
  if (vol) {
    vol.t = Math.min(1, vol.t + dt / 1.1);
    const e = vol.t * vol.t * (3 - 2 * vol.t);
    camera.position.lerpVectors(vol.p, suiviP, e); regard.lerpVectors(vol.r, suiviR, e);
    if (vol.t === 1) vol = null;
  } else { camera.position.copy(suiviP); regard.copy(suiviR); }
  camera.lookAt(regard);
  // Le sujet reste au milieu de la place laissée libre par le panneau.
  decal += (visee() - decal) * (calme.matches ? 1 : 1 - Math.exp(-dt * 4.5));
  if (Math.abs(decal) < .5) camera.clearViewOffset(); else camera.setViewOffset(innerWidth, innerHeight, -decal, 0, innerWidth, innerHeight);
}
function ajuster() {
  const l = innerWidth, h = innerHeight;
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.setSize(l, h, false);
  camera.aspect = l / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', ajuster);

function pas(dt) {
  conduire(dt);
  if (Math.max(Math.abs(position.x), Math.abs(position.z)) > carte.limite && ecran === 'conduite') recentrer();
  voiture.racine.position.copy(position);
  voiture.racine.position.y = carte.hauteur(position.x, position.z);
  voiture.racine.rotation.y = cap;
  voiture.animer({ angle: ecran === 'garage' ? .35 : -direction * angleMax(direction), avance: vitesse * dt, roulis, tangage, phares, freine });
  soleil.position.set(position.x + carte.soleil[0], carte.soleil[1], position.z + carte.soleil[2]);
  soleil.target.position.copy(position);
  placerCamera(dt);
  $('vitesse').textContent = enKmh(Math.abs(vitesse) / 27.78);
  $('gaz').style.transform = `scaleX(${Math.abs(gaz)})`;
}

/* ---------- Débogage à l'écran ---------- */
let images = 0, depuis = performance.now();
function afficherDebug() {
  $('debug').hidden = !reg.debug.infos;
  $('dbgInfos').checked = reg.debug.infos; $('dbgZones').checked = reg.debug.zones;
}
$('dbgInfos').onchange = e => { reg.debug.infos = e.target.checked; afficherDebug(); enregistrer(); };
$('dbgZones').onchange = e => { reg.debug.zones = e.target.checked; dessinerZones(); enregistrer(); };
setInterval(() => {
  const t = performance.now(), ips = images * 1000 / (t - depuis); images = 0; depuis = t;
  if (!reg.debug.infos) return;
  const degres = ((cap * 180 / Math.PI) % 360 + 360) % 360, { calls, triangles } = rendu.info.render;
  $('debug').textContent = [
    `images      ${ips.toFixed(0)}/s, ${calls} objets, ${(triangles / 1000).toFixed(0)}k triangles`,
    `lieu        ${carte.nom} (${ecran})`,
    `position    x ${position.x.toFixed(0)}  z ${position.z.toFixed(0)} cm, cap ${degres.toFixed(0)}°`,
    `simulation  ${Math.abs(vitesse).toFixed(0)} cm/s, volant ${(direction * 100).toFixed(0)} %`,
    `liaison     ${statut}`,
    `ordre       ${statut === 'connecte' && dernierOrdre ? `vitesse ${dernierOrdre.v}, direction ${dernierOrdre.d}` : 'aucun'}`,
    `programme   ${prog ? `étape ${prog.i + 1}/${traduit.etapes.length}${prog.reel ? ', voiture' : ', simulation'}` : 'arrêté'}`,
  ].join('\n');
}, 250);
charger(reg.carte); ajuster(); afficherCartes(); afficherDebug();
ecran = 'menu'; afficherEcran(); decal = visee();
let avantT = performance.now();
rendu.setAnimationLoop(t => {
  const dt = borner((t - avantT) / 1000, .001, .05); avantT = t;
  images++;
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
    if (!Object.hasOwn(CARTES, reg.carte)) reg.carte = 'circuit';
    reg.debug = { ...ORIGINE.debug, ...lues.debug };
    if (!CARROSSERIES[reg.skin.modele]) reg.skin.modele = 'gt';
    if (!PALETTES[reg.skin.palette]) reg.skin.palette = 'jaune';
  }
  for (const id of ['empattement', 'g', 'd']) $('br_' + id).value = reg.braquage[id];
  remplir.forEach(f => f());
  afficherReglages(); afficherBraquage(); changerSkin({}); afficherDebug(); afficherCartes();
  if (carte.nom !== reg.carte && ecran !== 'garage') { charger(reg.carte); afficherEcran(); } else dessinerZones();
  requestAnimationFrame(() => $('voile').classList.remove('ouvert'));
}
demarrer({ etat: afficherStatut, journal: m => noter(m.ligne), fiche: m => { $('fiche').textContent = m.texte; }, donnees: m => recevoirDonnees(m.donnees) });
