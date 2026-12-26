// Ce que l'appli enregistre, et la vérification de ce qu'elle relit.
import { CRANS, PREMIER } from './base.js';
import { CARROSSERIES, PALETTES } from './carrosseries.js';
import { CARTES } from './cartes.js';
import { nettoyerRecords } from './chrono.js';
import { nettoyerCircuits } from './circuits.js';
import { garder } from './liaison.js';
import { EXEMPLES, nettoyer } from './programme.js';

export const MODES = [                  // les noms sont traduits à l'affichage
  { nom: 'Débutant', max: 4 }, { nom: 'Ville', max: 5 },
  { nom: 'Sport', max: 6 }, { nom: 'Course', max: 7 },
];
const ORIGINE = {
  mode: 1, max: MODES.map(m => m.max), trim: 0, invGaz: false, invDir: false,
  mesures: { 4: [27.5, 58.5], 5: [50.5, 122], 6: [95, 171], 7: [131, 246] },   // relevées le 22/12/2026
  braquage: { empattement: 12.3, g: '', d: '', tg: 0, td: 0 },                  // cm, et durée d'un demi-tour en s
  skin: { modele: 'gt', palette: 'jaune', no: '01' },
  prog: { actif: 0, liste: EXEMPLES },
  circuits: [], records: {}, jeu: { fantome: true, sons: true, volume: 50 },
  langue: '', carte: 'circuit', debug: { infos: false, zones: false },
};
/** Toujours le même objet : on le remplit, on ne le remplace pas. */
export const reg = structuredClone(ORIGINE);
export const enregistrer = () => garder(reg);
export const circuitActuel = () => reg.circuits.find(c => 'perso:' + c.id === reg.carte);

/** Remet les réglages d'usine, sans toucher aux mesures ni à ce que l'utilisateur a créé. */
export function remettreOrigine() {
  const { mode, max, trim, invGaz, invDir } = structuredClone(ORIGINE);
  Object.assign(reg, { mode, max, trim, invGaz, invDir });
}

const objet = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const entier = (v, a, b, defaut) => (Number.isInteger(v) && v >= a && v <= b ? v : defaut);
const longueur = v => (Number.isFinite(v) && v >= 0 && v <= 2000 ? v : '');
/** Un fichier abîmé ou modifié à la main ne doit jamais empêcher l'appli de démarrer. */
export function adopter(lues) {
  const l = objet(lues), o = structuredClone(ORIGINE), br = objet(l.braquage), skin = objet(l.skin), prog = objet(l.prog), jeu = objet(l.jeu), debug = objet(l.debug);
  const mesures = Object.fromEntries(Object.entries(objet(l.mesures)).filter(([n, m]) => /^[1-7]$/.test(n) && Array.isArray(m) && m.length === 2).map(([n, m]) => [n, m.map(longueur)]));
  const liste = (Array.isArray(prog.liste) ? prog.liste : []).map(p => ({ nom: String(p?.nom ?? '').slice(0, 40), blocs: nettoyer(p?.blocs) }));
  const booleen = (v, defaut) => (typeof v === 'boolean' ? v : defaut);
  Object.assign(reg, {
    mode: entier(l.mode, 0, MODES.length - 1, o.mode),
    max: o.max.map((m, i) => entier(l.max?.[i], PREMIER, CRANS, m)),
    trim: entier(l.trim, -2, 2, 0), invGaz: booleen(l.invGaz, false), invDir: booleen(l.invDir, false),
    mesures: l.mesures ? mesures : o.mesures,
    braquage: { empattement: longueur(br.empattement) || o.braquage.empattement, g: longueur(br.g), d: longueur(br.d), tg: longueur(br.tg) || 0, td: longueur(br.td) || 0 },
    skin: {
      modele: Object.hasOwn(CARROSSERIES, skin.modele) ? skin.modele : o.skin.modele,
      palette: Object.hasOwn(PALETTES, skin.palette) ? skin.palette : o.skin.palette,
      no: /^[0-9]{1,2}$/.test(skin.no) ? String(skin.no) : o.skin.no,
    },
    prog: liste.length ? { liste, actif: entier(prog.actif, 0, liste.length - 1, 0) } : o.prog,
    circuits: nettoyerCircuits(l.circuits), records: nettoyerRecords(l.records),
    jeu: { fantome: booleen(jeu.fantome, true), sons: booleen(jeu.sons, true), volume: entier(jeu.volume, 0, 100, o.jeu.volume) },
    debug: { infos: booleen(debug.infos, false), zones: booleen(debug.zones, false) },
    langue: ['fr', 'en'].includes(l.langue) ? l.langue : '', carte: String(l.carte),
  });
  if (!Object.hasOwn(CARTES, reg.carte) && !circuitActuel()) reg.carte = o.carte;
}
