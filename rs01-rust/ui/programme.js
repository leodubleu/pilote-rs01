// Mode programmation : une pile de blocs, traduite en étapes que la conduite exécute.
import { t as traduit } from './textes.js';

/* ---------- Les blocs ---------- */
export const BLOCS = {
  avancer: { nom: 'Avancer', neuf: { n: 50, u: 'cm', m: 1 } },
  reculer: { nom: 'Reculer', neuf: { n: 50, u: 'cm', m: 1 } },
  gauche: { nom: 'Tourner à gauche', neuf: { n: 90 } },
  droite: { nom: 'Tourner à droite', neuf: { n: 90 } },
  attendre: { nom: 'Attendre', neuf: { n: 1 } },
  repeter: { nom: 'Répéter', neuf: { n: 3 } },
};
const LIMITES = { cm: [1, 1000], s: [.1, 30], angle: [5, 720], attendre: [.1, 60], repeter: [1, 50] };
const limites = b => LIMITES[b.t === 'gauche' || b.t === 'droite' ? 'angle' : b.u || b.t];
const borner = (v, [a, b]) => Math.min(b, Math.max(a, v));
const B = (t, n, plus) => ({ t, ...BLOCS[t].neuf, n, ...plus });

export const EXEMPLES = [
  { nom: traduit('Slalom'), blocs: [B('repeter', 2, { blocs: [B('gauche', 45), B('droite', 90), B('gauche', 45)] })] },
  { nom: traduit('Carré'), blocs: [B('repeter', 4, { blocs: [B('avancer', 40), B('droite', 90)] })] },
  { nom: traduit('Huit'), blocs: [B('gauche', 360), B('droite', 360)] },
];

/** Ne garde d'un fichier de réglages que des blocs valides. */
export function nettoyer(blocs, profondeur = 0) {
  if (!Array.isArray(blocs) || profondeur > 5) return [];
  return blocs.filter(b => b && Object.hasOwn(BLOCS, b.t)).slice(0, 200).map(b => {
    const p = { t: b.t, ...BLOCS[b.t].neuf };
    if (p.u && b.u === 's') p.u = 's';
    if (p.m !== undefined && [0, 1, 2, 3].includes(b.m)) p.m = b.m;
    if (Number.isFinite(b.n)) p.n = borner(b.n, limites(p));
    if (b.t === 'repeter') { p.n = Math.round(p.n); p.blocs = nettoyer(b.blocs, profondeur + 1); }
    return p;
  });
}

/* ---------- Des blocs aux étapes ----------
   Étape : { bloc, cran, volant, ms, roue, ds }. Le moteur pousse `ms`, puis la voiture finit sa
   course pendant `roue`, déjà comprise dans les distances mesurées. `ds` : chemin en cm. */
const ROUE_LIBRE = 700, BRAQUER = 300, MAX_ETAPES = 2000, MAX_MS = 600000;
export function traduire(blocs, voiture) {
  const etapes = [];
  let volant = 0, total = 0;
  const pousser = e => {
    etapes.push(e); total += e.ms + e.roue;
    if (etapes.length > MAX_ETAPES || total > MAX_MS) throw new RangeError(traduit('Programme trop long : 10 minutes au plus.'));
  };
  const rouler = (bloc, cran, v, ms, ds) => {
    if (v !== volant) { volant = v; pousser({ bloc, cran: 0, volant, ms: BRAQUER, roue: 0, ds: 0 }); }
    pousser({ bloc, cran, volant, ms, roue: ROUE_LIBRE, ds });
  };
  const suivre = pile => {
    for (const b of pile) {
      if (b.t === 'avancer' || b.t === 'reculer') {
        const sens = b.t === 'avancer' ? 1 : -1, cran = voiture.cran(b.m);
        const s = b.u === 's' ? b.n : voiture.duree(cran, b.n);
        rouler(b, sens * cran, 0, s * 1000, sens * (b.u === 's' ? voiture.distance(cran, b.n) : b.n));
      } else if (b.t === 'gauche' || b.t === 'droite') {
        const cote = b.t === 'gauche' ? -1 : 1, { cran, s, cm } = voiture.virage(cote, b.n);
        rouler(b, cran, cote, s * 1000, cm);
      } else if (b.t === 'attendre') pousser({ bloc: b, cran: 0, volant, ms: b.n * 1000, roue: 0, ds: 0 });
      else if (b.blocs.length) for (let i = 0; i < b.n; i++) suivre(b.blocs);
    }
  };
  suivre(blocs);
  return { etapes, ms: total };
}

/** Points du trajet prévu, tous les 3 cm environ. `rayon(cote)` en cm. */
export function tracer(etapes, depart, rayon) {
  let { x, z, cap } = depart;
  const points = [[x, z]];
  for (const e of etapes) {
    if (!e.ds) continue;
    const n = Math.ceil(Math.abs(e.ds) / 3), d = e.ds / n;
    for (let i = 0; i < n; i++) {
      const tour = e.volant ? -e.volant * d / rayon(e.volant) : 0;
      x += Math.sin(cap + tour / 2) * d; z += Math.cos(cap + tour / 2) * d; cap += tour;
      points.push([x, z]);
    }
  }
  return points;
}

/* ---------- L'éditeur ---------- */
export function creerEditeur({ pile: racine, palette, modes, change }) {
  let blocs = [], prise = null;
  const el = (nom, classe, texte) => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte) e.textContent = texte; return e; };
  const noeuds = new Map();                   // bloc -> élément

  function trouver(b, pile = blocs, parent = null) {
    const i = pile.indexOf(b);
    if (i >= 0) return { pile, i, parent };
    for (const p of pile) if (p.blocs) { const r = trouver(b, p.blocs, p); if (r) return r; }
    return null;
  }
  const choix = (valeur, options, nom, f) => {
    const s = el('select'); s.setAttribute('aria-label', nom);
    options.forEach(([v, texte]) => s.append(new Option(texte, v)));
    s.value = valeur; s.onchange = () => f(s.value);
    return s;
  };
  function dessinerBloc(b) {
    const boite = el('div', `bloc ${b.t}`), tete = el('div', 'tete'), bloc = traduit(BLOCS[b.t].nom);
    tete.tabIndex = 0;
    tete.setAttribute('aria-label', traduit('{bloc}. Flèches pour déplacer, Suppr pour enlever.', { bloc }));
    const n = el('input'); n.type = 'number'; n.step = b.t === 'repeter' ? 1 : 'any'; n.value = b.n;
    [n.min, n.max] = limites(b); n.setAttribute('aria-label', traduit('{bloc} : valeur', { bloc }));
    n.oninput = () => { if (n.value !== '' && Number.isFinite(+n.value)) { b.n = borner(+n.value, limites(b)); if (b.t === 'repeter') b.n = Math.round(b.n); change(); } };
    n.onblur = () => { n.value = b.n; };
    tete.append(el('span', 'nom', bloc), n);
    if (b.u) {
      tete.append(choix(b.u, [['cm', 'cm'], ['s', 's']], traduit('Unité'), v => { b.u = v; b.n = v === 's' ? 1 : 50; dessiner(b); change(); }));
      tete.append(choix(b.m, modes.map((m, i) => [i, m]), traduit('Vitesse'), v => { b.m = +v; change(); }));
    } else tete.append(el('span', '', { attendre: 's', repeter: traduit('fois') }[b.t] || '°'));
    const x = el('button', 'oter', '×'); x.setAttribute('aria-label', traduit('Enlever « {bloc} »', { bloc }));
    x.onclick = () => oter(b);
    tete.append(x); boite.append(tete);
    tete.onpointerdown = e => { if (!e.target.closest('input, select, button')) saisir(e, b, false); };
    tete.onkeydown = e => { if (e.target === tete) auClavier(e, b); };
    if (b.blocs) { const c = el('div', 'pile corps'); remplir(c, b.blocs); boite.append(c); }
    noeuds.set(b, boite);
    return boite;
  }
  function remplir(conteneur, pile) {
    conteneur._pile = pile;
    conteneur.replaceChildren(...pile.map(dessinerBloc));
    if (!pile.length) conteneur.append(el('p', 'vide', traduit(pile === blocs ? 'Clique sur un bloc ci-dessus, ou glisse-le ici.' : 'Glisse des blocs ici.')));
  }
  function dessiner(vise) {
    noeuds.clear(); remplir(racine, blocs);
    if (vise) noeuds.get(vise)?.firstChild.focus({ preventScroll: false });
  }
  function oter(b) { const o = trouver(b); if (o) { o.pile.splice(o.i, 1); dessiner(); change(); } }

  function auClavier(e, b) {
    const o = trouver(b);
    if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); return oter(b); }
    const poser = (pile, i) => { o.pile.splice(o.i, 1); pile.splice(i, 0, b); dessiner(b); change(); };
    if (!e.code.startsWith('Arrow')) return;
    e.preventDefault();
    if (e.code === 'ArrowUp' && o.i > 0) poser(o.pile, o.i - 1);
    else if (e.code === 'ArrowDown' && o.i < o.pile.length - 1) poser(o.pile, o.i + 1);
    else if (e.code === 'ArrowRight') {        // entrer dans la boucle du dessus
      const avant = o.pile[o.i - 1];
      if (avant?.blocs) poser(avant.blocs, avant.blocs.length);
    } else if (e.code === 'ArrowLeft' && o.parent) { const p = trouver(o.parent); poser(p.pile, p.i + 1); }
  }

  /* Glisser-déposer à la main : celui du navigateur se comporte mal dans une vue web embarquée. */
  const repere = el('div', 'repere');
  function saisir(e, b, neuf) {
    if (e.button || prise) return;
    const cible = e.currentTarget, x0 = e.clientX, y0 = e.clientY;
    cible.setPointerCapture(e.pointerId);
    prise = { b, neuf, bouge: false, fantome: null };
    const bouger = ev => {
      if (!prise.bouge) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
        prise.bouge = true;
        prise.fantome = el('div', `fantome ${b.t}`, traduit(BLOCS[b.t].nom)); document.body.append(prise.fantome);
        noeuds.get(b)?.classList.add('pris');
      }
      prise.fantome.style.transform = `translate(${ev.clientX + 8}px, ${ev.clientY - 14}px)`;
      viser(ev.clientX, ev.clientY);
    };
    const finir = ev => {
      cible.removeEventListener('pointermove', bouger);
      for (const n of ['pointerup', 'pointercancel']) cible.removeEventListener(n, finir);
      const p = prise; prise = null;
      p.fantome?.remove(); noeuds.get(b)?.classList.remove('pris');
      const dans = repere.parentNode;
      if (p.bouge && dans && ev.type === 'pointerup') {
        const suivant = repere.nextElementSibling, pile = dans._pile;
        const apres = suivant ? pile.find(q => noeuds.get(q) === suivant) : null;
        if (apres !== b) {
          if (!neuf) { const o = trouver(b); o.pile.splice(o.i, 1); }
          pile.splice(apres ? pile.indexOf(apres) : pile.length, 0, b);
        }
        repere.remove(); dessiner(b); change();
      } else repere.remove();
      if (p.neuf && p.bouge) cible._glisse = true;   // le clic qui suit ne doit rien ajouter
    };
    cible.addEventListener('pointermove', bouger);
    for (const n of ['pointerup', 'pointercancel']) cible.addEventListener(n, finir);
  }
  function viser(x, y) {
    const pris = noeuds.get(prise.b), cadre = racine.getBoundingClientRect();
    if (x < cadre.left - 30 || x > cadre.right + 30 || y < cadre.top - 30) return repere.remove();
    if (y > cadre.bottom - 24) racine.scrollTop += 10; else if (y < cadre.top + 24) racine.scrollTop -= 10;
    let dans = racine;
    for (const c of racine.querySelectorAll('.corps')) {
      const r = c.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom && !pris?.contains(c)) dans = c;   // la dernière trouvée est la plus profonde
    }
    const apres = [...dans.children].find(c => { const r = c.getBoundingClientRect(); return c.classList.contains('bloc') && y < r.top + r.height / 2; });
    dans.insertBefore(repere, apres || null);
  }

  for (const t in BLOCS) {
    const b = el('button', t, traduit(BLOCS[t].nom)), neuf = () => ({ t, ...BLOCS[t].neuf, ...(t === 'repeter' && { blocs: [] }) });
    b.onpointerdown = e => { b._glisse = false; saisir(e, neuf(), true); };
    b.onclick = () => {
      if (b._glisse) { b._glisse = false; return; }
      blocs.push(neuf()); dessiner(); racine.scrollTop = racine.scrollHeight; change();
    };
    palette.append(b);
  }
  return {
    charger(liste) { blocs = liste; dessiner(); },
    surligner(b) {
      racine.querySelector('.encours')?.classList.remove('encours');
      const n = b && noeuds.get(b);
      if (n) { n.classList.add('encours'); n.firstChild.scrollIntoView({ block: 'nearest' }); }
    },
    verrouiller(oui) { racine.inert = palette.inert = oui; },
  };
}
