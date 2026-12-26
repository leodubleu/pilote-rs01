// La liaison avec la vraie voiture, vue de l'interface.
import { $, etat } from './base.js';
import { envoyer } from './liaison.js';
import { arreterTest } from './reglages.js';

export function afficherStatut({ statut: s, message }) {
  etat.statut = s;
  const textes = {
    deconnecte: 'Voiture non connectée : tu conduis en simulation',
    recherche: message || 'Recherche de la voiture… garde-la allumée, tout près de l’ordinateur',
    connecte: `${message} connectée`,
    erreur: message,
  };
  $('statut').textContent = textes[s];
  $('statut').className = s;
  $('connexion').textContent = { connecte: 'Déconnecter', recherche: 'Annuler', erreur: 'Réessayer' }[s] || 'Connecter la voiture';
  if (s !== 'connecte' && (etat.test || etat.prog?.reel)) arreterTest();
  $('lancer').disabled = !etat.prog && s !== 'connecte';
  for (const b of document.querySelectorAll('#mesures button, #tourG, #tourD, #dbgEnvoyer')) b.disabled = s !== 'connecte';
}
afficherStatut({ statut: etat.statut });
$('connexion').onclick = e => {
  e.currentTarget.blur();
  envoyer({ type: ['connecte', 'recherche'].includes(etat.statut) ? 'deconnecter' : 'connecter' });
};
export function noter(ligne) {
  const l = $('lignes'), enBas = l.scrollHeight - l.scrollTop - l.clientHeight < 30;
  l.append(`${new Date().toLocaleTimeString('fr-FR')}  ${ligne}\n`);
  while (l.childNodes.length > 300) l.firstChild.remove();
  if (enBas) l.scrollTop = l.scrollHeight;
}
