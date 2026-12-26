// La liaison avec la vraie voiture, vue de l'interface.
import { $, etat } from './base.js';
import { envoyer } from './liaison.js';
import { arreterTest } from './reglages.js';
import { t } from './textes.js';

/** Traduit une phrase venue du programme ; le détail technique entre parenthèses, à la fin, reste tel quel. */
function phrase(message) {
  const [, texte, detail = ''] = /^(.*?)( \([^()]*(?:\([^()]*\))?[^()]*\))?$/s.exec(message);
  return t(texte) + detail;
}
export function afficherStatut({ statut: s, message }) {
  etat.statut = s;
  const textes = {
    deconnecte: t('Voiture non connectée : tu conduis en simulation'),
    recherche: message ? phrase(message) : t('Recherche de la voiture… garde-la allumée, tout près de l\'ordinateur'),
    connecte: t('{nom} connectée', { nom: message }),
    erreur: phrase(message ?? ''),
  };
  $('statut').textContent = textes[s];
  $('statut').className = s;
  $('connexion').textContent = t({ connecte: 'Déconnecter', recherche: 'Annuler la recherche', erreur: 'Réessayer' }[s] || 'Connecter la voiture');
  if (s !== 'connecte' && (etat.test || etat.prog?.reel)) arreterTest();
  $('lancer').disabled = !etat.prog && s !== 'connecte';
  for (const b of document.querySelectorAll('#mesures button, #tourG, #tourD, #dbgEnvoyer')) b.disabled = s !== 'connecte';
}
afficherStatut({ statut: etat.statut });
$('connexion').onclick = e => {
  e.currentTarget.blur();
  envoyer({ type: ['connecte', 'recherche'].includes(etat.statut) ? 'deconnecter' : 'connecter' });
};
export function afficherFiche({ nom, connectable }) {
  const suite = { true: 'Elle dit accepter une vraie connexion Bluetooth.', false: 'Elle refuse toute vraie connexion : elle écoute et répond, c\'est tout.' }[connectable] || 'Elle ne dit pas si elle accepte une vraie connexion.';
  $('fiche').textContent = `${nom ? t('La voiture s\'annonce sous le nom « {nom} ».', { nom }) : t('La voiture s\'annonce sans nom.')} ${t(suite)}`;
}
export function noter(ligne) {
  const l = $('lignes'), enBas = l.scrollHeight - l.scrollTop - l.clientHeight < 30;
  l.append(`${new Date().toLocaleTimeString('fr-FR')}  ${ligne}\n`);
  while (l.childNodes.length > 300) l.firstChild.remove();
  if (enBas) l.scrollTop = l.scrollHeight;
}
