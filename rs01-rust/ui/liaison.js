// Pont entre la page et le programme Rust. Pas de réseau : la fenêtre passe les messages.
export const envoyer = o => window.ipc?.postMessage(JSON.stringify(o));

let attente;
export function garder(donnees) {             // au plus une écriture toutes les 300 ms
  clearTimeout(attente);
  attente = setTimeout(() => envoyer({ type: 'garder', donnees }), 300);
}
export function demarrer(recepteurs) {
  window.recevoir = m => recepteurs[m.type]?.(m);
  envoyer({ type: 'pret' });
}
