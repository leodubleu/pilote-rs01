// Les deux langues. Le texte français sert de clé ; l'anglais est ici.
// Sans page (les tests), tout reste en français.
const EN = {
  // En-tête et menu
  'Vue 3D de la voiture': '3D view of the car', 'Plan du circuit': 'Track map',
  'Voiture non connectée : tu conduis en simulation': 'Car not connected: you are driving in simulation',
  'Connecter la voiture': 'Connect the car', 'Menu': 'Menu', 'Conduire': 'Drive', 'Programmer': 'Program', 'Circuits': 'Tracks', 'Garage': 'Garage', 'Réglages': 'Settings',
  'Où rouler ?': 'Where to drive?', 'Carte': 'Map', 'Créer un circuit': 'Create a track',
  // Réglages
  'Correction de trajectoire': 'Steering trim', 'Si la voiture tire d\'un côté en ligne droite, décale le curseur du côté opposé.': 'If the car pulls to one side when going straight, move the slider the other way.',
  'Inverser avant et arrière': 'Swap forward and reverse', 'Inverser gauche et droite': 'Swap left and right',
  'Langue': 'Language', 'Français': 'Français', 'English': 'English',
  'Jeu': 'Game', 'Rouler contre le fantôme du record': 'Race the ghost of the best lap', 'Sons': 'Sounds', 'Volume': 'Volume',
  'Manette :': 'Gamepad:', 'Aucune. Branche-la, puis appuie sur un de ses boutons.': 'None. Plug it in, then press one of its buttons.', 'Reliée : {nom}': 'Connected: {nom}',
  'Effacer le record de ce circuit': 'Delete this track\'s best lap', 'Vraiment effacer ?': 'Really delete?',
  'Commandes de la manette': 'Gamepad controls',
  'Gâchettes : avancer et reculer. Stick gauche ou croix : tourner. B : arrêt. A : phares. Y : caméra. X : recommencer. LB et RB : mode. Start : menu. Noms des boutons d\'une manette Xbox.': 'Triggers: forward and reverse. Left stick or D-pad: steer. B: stop. A: headlights. Y: camera. X: restart. LB and RB: mode. Start: menu. Button names from an Xbox controller.',
  'Mesurer les vitesses': 'Measure the speeds',
  'Pose la voiture au sol, repère son avant. ▶ la fait rouler 1 s, puis 2 s depuis le même départ. Note les deux distances en cm : la différence donne la vraie vitesse. Espace arrête tout.': 'Put the car on the floor and mark where its front is. ▶ drives it for 1 s, then 2 s from the same start. Enter both distances in cm: the difference gives the real speed. Space stops everything.',
  'Connecte la voiture pour commencer.': 'Connect the car to begin.', 'Cran': 'Step', '1 s': '1 s', '2 s': '2 s', 'km/h': 'km/h', 'km/h estimés': 'km/h (estimated)',
  'Mesurer le braquage': 'Measure the steering',
  'Pose la voiture au sol et marque le milieu de ses roues arrière. ▶ la fait tourner à fond, au cran le plus lent. Appuie sur Espace quand elle a fait demi-tour, puis mesure l\'écart entre les deux positions. La durée du demi-tour est notée toute seule : elle règle les virages du mode programmation.': 'Put the car on the floor and mark the middle of its rear wheels. ▶ makes it turn at full lock, at the slowest step. Press Space when it has made a half turn, then measure the gap between the two positions. The half-turn time is recorded for you: it sets the turns in programming mode.',
  'Entre les axes des roues avant et arrière': 'Between the front and rear axles', 'cm': 'cm', 'Demi-tour à gauche': 'Half turn left', 'Demi-tour à droite': 'Half turn right',
  'Écart à gauche': 'Gap, left', 'Écart à droite': 'Gap, right', 'Écart à gauche en cm': 'Left gap in cm', 'Écart à droite en cm': 'Right gap in cm',
  'Débogage': 'Debugging', 'Afficher les infos en direct': 'Show live info', 'Afficher les zones de choc': 'Show collision zones',
  'Ordre brut, pendant 1 s': 'Raw command, for 1 s', 'Vitesse': 'Speed', 'Direction': 'Steering', 'Envoyer': 'Send', 'De -7 à 7. Négatif : arrière ou gauche.': 'From -7 to 7. Negative: reverse or left.',
  'Journal Bluetooth': 'Bluetooth log', 'Connecte la voiture pour voir ce qu\'elle annonce.': 'Connect the car to see what it announces.',
  'Copier le journal': 'Copy the log', 'Copié': 'Copied', 'Copie impossible': 'Could not copy',
  'Exporter le journal': 'Export the log', 'Enregistré dans Téléchargements': 'Saved to Downloads', 'Échec : utilise Copier': 'Failed: use Copy',
  'Le journal ne contient que les échanges avec la voiture, pas les autres appareils autour.': 'The log only holds the exchanges with the car, not the other devices around you.',
  'Remettre les valeurs d\'origine': 'Restore the defaults',
  'Vitesse max {mode}': 'Top speed, {mode}', 'cran {n}, {v} km/h': 'step {n}, {v} km/h',
  '{n} cran à gauche': '{n} step left', '{n} cran à droite': '{n} step right', '{n} crans à gauche': '{n} steps left', '{n} crans à droite': '{n} steps right', 'aucune': 'none',
  'Mesure l\'écart entre le départ et l\'arrivée, au milieu des roues arrière.': 'Measure the gap between start and finish, at the middle of the rear wheels.', 'Essai arrêté.': 'Test stopped.',
  'Cran {n} pendant {s} s : départ dans 2 secondes…': 'Step {n} for {s} s: starting in 2 seconds…', 'Elle roule…': 'It is moving…',
  'Mesure la distance parcourue et note-la, cran {n}, colonne {s} s.': 'Measure the distance and enter it at step {n}, column {s} s.',
  'Rouler {s} s au cran {n}': 'Drive {s} s at step {n}', 'Distance en cm, cran {n}, {s} s': 'Distance in cm, step {n}, {s} s',
  'demi-tour en {s} s': 'half turn in {s} s', '{a}°, rayon {r} cm': '{a}°, radius {r} cm',
  'Départ dans 2 secondes…': 'Starting in 2 seconds…', 'Appuie sur Espace quand elle a fait demi-tour.': 'Press Space when it has made a half turn.', 'Vitesse {v}, direction {d}…': 'Speed {v}, steering {d}…',
  'Débutant': 'Beginner', 'Ville': 'City', 'Sport': 'Sport', 'Course': 'Race',
  // Garage
  'Modèle': 'Model', 'Couleurs': 'Colours', 'Numéro': 'Number',
  'GT endurance': 'Endurance GT', 'Rallye compacte': 'Compact rally', 'Coupé de tourisme': 'Touring coupe', 'Muscle car': 'Muscle car', 'Prototype': 'Prototype',
  'Jaune et noir': 'Yellow and black', 'Rouge et blanc': 'Red and white', 'Bleu et orange': 'Blue and orange', 'Blanc et vert': 'White and green', 'Vert foncé et crème': 'Dark green and cream', 'Noir et or': 'Black and gold', 'Azur et marine': 'Azure and navy', 'Gris et rouge': 'Grey and red',
  // Programmation
  'Programmation': 'Programming', 'Programme': 'Program', 'Nouveau': 'New', 'Supprimer': 'Delete', 'Vraiment ?': 'Really?', 'Nom du programme': 'Program name', 'Blocs à ajouter': 'Blocks to add',
  'Simuler': 'Simulate', 'Lancer sur la voiture': 'Run on the car', 'Arrêter': 'Stop', 'Sans nom': 'Untitled', 'Programme {n}': 'Program {n}',
  'Avancer': 'Forward', 'Reculer': 'Reverse', 'Tourner à gauche': 'Turn left', 'Tourner à droite': 'Turn right', 'Attendre': 'Wait', 'Répéter': 'Repeat',
  'Slalom': 'Slalom', 'Carré': 'Square', 'Huit': 'Figure eight', 'Unité': 'Unit', 'fois': 'times', 's': 's',
  '{bloc}. Flèches pour déplacer, Suppr pour enlever.': '{bloc}. Arrow keys to move, Delete to remove.', '{bloc} : valeur': '{bloc}: value', 'Enlever « {bloc} »': 'Remove "{bloc}"',
  'Clique sur un bloc ci-dessus, ou glisse-le ici.': 'Click a block above, or drag it here.', 'Glisse des blocs ici.': 'Drag blocks here.',
  'Programme trop long : 10 minutes au plus.': 'Program too long: 10 minutes at most.', 'Programme vide.': 'Empty program.',
  'Environ {s} s et {m} m.': 'About {s} s and {m} m.', 'Le trajet touche un obstacle, en rose.': 'The path hits an obstacle, in pink.',
  'Virages estimés : chronomètre un demi-tour dans Réglages > Mesurer le braquage.': 'Turns are estimated: time a half turn in Settings > Measure the steering.',
  'La voiture roule. Espace arrête tout.': 'The car is moving. Space stops everything.', 'Simulation. Espace arrête tout.': 'Simulation. Space stops everything.',
  'Terminé.': 'Done.', 'Arrêté.': 'Stopped.', 'Choc : la voiture a touché un obstacle.': 'Crash: the car hit an obstacle.',
  // Éditeur de circuits
  'Éditeur de circuits': 'Track editor', 'Circuit': 'Track', 'Copier': 'Copy', 'Nom du circuit': 'Track name', 'Outil': 'Tool', 'Modifier': 'Edit', 'Dessiner': 'Draw', 'Cône': 'Cone', 'Muret': 'Barrier', 'Pneus': 'Tyres',
  'Modifier : tire un point, ou clique sur la route pour en ajouter un. Dessiner : trace une boucle d\'un seul geste. Un carreau fait 50 cm.': 'Edit: drag a point, or click the road to add one. Draw: trace a loop in one stroke. One square is 50 cm.',
  'Départ ici': 'Start here', 'Tourner': 'Rotate', 'Enlever': 'Remove', 'Annuler': 'Undo', 'Inverser le sens': 'Reverse direction', 'Ôter les obstacles': 'Remove obstacles', 'Essayer': 'Try it',
  'Tracé trop court : garde le bouton enfoncé et fais une boucle.': 'Line too short: hold the button down and draw a loop.', 'Un tour fait {m} m.': 'One lap is {m} m.', 'En rose, des virages trop serrés pour la voiture.': 'In pink, turns too tight for the car.',
  'Point de la route': 'Road point', 'Départ': 'Start', 'Mon circuit': 'My track', 'Circuit {n}': 'Track {n}', '{nom} (copie)': '{nom} (copy)',
  // Cartes
  'Le tapis de course': 'The race mat', 'Maison': 'House', 'Salon, cuisine, chambre': 'Living room, kitchen, bedroom', 'Vierge': 'Blank', 'Sol gradué, sans obstacle': 'Marked floor, no obstacles', 'Record {t}': 'Best {t}', 'Ton circuit': 'Your track',
  // Conduite et chrono
  'Commandes': 'Controls', 'Gauche': 'Left', 'Droite': 'Right', 'Z': 'W', 'Q': 'A', 'S': 'S', 'D': 'D', 'ZQSD': 'WASD', '0,0': '0.0', '0,00': '0.00', 'Mode de vitesse': 'Speed mode',
  'ou': 'or', '↑←↓→': '↑←↓→', '▶': '▶', 'conduire': 'drive', 'Espace': 'Space', 'arrêt': 'stop', '1': '1', 'à': 'to', '4': '4', 'mode': 'mode', 'L': 'L', 'phares': 'headlights', 'C': 'C', 'caméra': 'camera', 'R': 'R', 'recommencer': 'restart',
  'G': 'G', 'garage': 'garage', 'P': 'P', 'programmer': 'program', 'M': 'M', 'menu': 'menu', 'E': 'E', 'circuits': 'tracks', 'F': 'F', 'fantôme': 'ghost', 'N': 'N', 'sons': 'sounds',
  'Record battu de {t} s !': 'Best lap beaten by {t} s!', 'Premier temps enregistré !': 'First lap time saved!', '{t}, à {d} du record': '{t}, {d} off the best lap', 'Record {t}, {mode}': 'Best {t}, {mode}', 'Pas encore de record': 'No best lap yet', 'Dernier {t}': 'Last {t}',
  'Hors piste : reviens où tu es sorti, ou R pour recommencer': 'Off track: go back to where you left it, or press R to restart',
  // Infos en direct
  'images': 'frames', '{n}/s, {o} objets, {t}k triangles': '{n}/s, {o} objects, {t}k triangles', 'lieu': 'place', 'position': 'position', 'x {x}  z {z} cm, cap {c}°': 'x {x}  z {z} cm, heading {c}°', 'simulation': 'simulation', '{v} cm/s, volant {d} %': '{v} cm/s, steering {d}%',
  'liaison': 'link', 'ordre': 'command', 'vitesse {v}, direction {d}': 'speed {v}, steering {d}', 'aucun': 'none', 'programme': 'program', 'étape {i}/{n}, voiture': 'step {i}/{n}, car', 'étape {i}/{n}, simulation': 'step {i}/{n}, simulation', 'arrêté': 'stopped',
  // Liaison avec la voiture. Les phrases viennent en partie de src/pilote.rs, radio_mac.rs et radio_windows.rs.
  'Recherche de la voiture… garde-la allumée, tout près de l\'ordinateur': 'Looking for the car… keep it on, right next to the computer', '{nom} connectée': '{nom} connected', 'Déconnecter': 'Disconnect', 'Annuler la recherche': 'Cancel', 'Réessayer': 'Try again',
  'La voiture s\'annonce sous le nom « {nom} ».': 'The car announces itself as "{nom}".', 'La voiture s\'annonce sans nom.': 'The car announces itself without a name.',
  'Elle dit accepter une vraie connexion Bluetooth.': 'It says it accepts a real Bluetooth connection.', 'Elle refuse toute vraie connexion : elle écoute et répond, c\'est tout.': 'It refuses any real connection: it listens and answers, that is all.', 'Elle ne dit pas si elle accepte une vraie connexion.': 'It does not say whether it accepts a real connection.',
  'Le Bluetooth de l\'ordinateur ne répond pas. As-tu accepté la demande d\'autorisation ?': 'The computer\'s Bluetooth is not responding. Did you accept the permission request?',
  'L\'appli CaDA de l\'iPhone émet encore, et la voiture lui obéit à elle. Ferme-la complètement, puis réessaie.': 'The CaDA app on the iPhone is still transmitting, and the car obeys it. Close it completely, then try again.',
  'La voiture ne répond pas. Éteins-la, rallume-la tout près, appli CaDA fermée et télécommande éteinte, puis réessaie. Si ce n\'est pas une RS.01, elle n\'est peut-être pas prise en charge.': 'The car is not answering. Turn it off and on again close by, with the CaDA app closed and the remote off, then try again. If it is not an RS.01, it may not be supported.',
  'Voiture CaDA non reconnue : elle ne parle pas comme la RS.01, et Pilobrik ne sait pas encore la piloter. Pour aider, exporte le journal dans Réglages > Débogage.': 'CaDA car not recognised: it does not talk like the RS.01, and Pilobrik cannot drive it yet. To help, export the log in Settings > Debugging.',
  'Liaison perdue, je rappelle la voiture…': 'Link lost, calling the car again…',
  'macOS bloque le Bluetooth. Va dans Réglages Système > Confidentialité et sécurité > Bluetooth, autorise Pilobrik, puis relance l\'appli.': 'macOS is blocking Bluetooth. Go to System Settings > Privacy & Security > Bluetooth, allow Pilobrik, then restart the app.',
  'Le Bluetooth du Mac est éteint. Allume-le puis réessaie.': 'The Mac\'s Bluetooth is off. Turn it on, then try again.', 'Ce Mac ne sait pas émettre en Bluetooth LE.': 'This Mac cannot transmit over Bluetooth LE.',
  'Le Bluetooth du PC est éteint. Allume-le puis réessaie.': 'The PC\'s Bluetooth is off. Turn it on, then try again.', 'Windows ne trouve pas d\'adaptateur Bluetooth sur ce PC.': 'Windows cannot find a Bluetooth adapter on this PC.',
  'Windows n\'arrive pas à écouter en Bluetooth.': 'Windows cannot listen over Bluetooth.', 'Windows refuse d\'émettre en Bluetooth.': 'Windows refuses to transmit over Bluetooth.',
  'Windows n\'arrive pas à émettre. Vérifie que le Bluetooth est allumé ; sinon, cet adaptateur ne sait pas diffuser en Bluetooth LE.': 'Windows cannot transmit. Check that Bluetooth is on; if it is, this adapter cannot broadcast over Bluetooth LE.',
};

/** « fr » ou « en » : le choix enregistré, donné dans l'adresse par le programme, sinon la langue du système. */
function trouverLangue() {
  if (!globalThis.document) return 'fr';
  const choisie = new URLSearchParams(location.search).get('langue');
  if (choisie === 'fr' || choisie === 'en') return choisie;
  return navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}
export const langue = trouverLangue();
export const connus = Object.keys(EN);

/** Le texte dans la bonne langue ; `{x}` est remplacé par `valeurs.x`. */
export function t(texte, valeurs = {}) {
  const modele = langue === 'en' && Object.hasOwn(EN, texte) ? EN[texte] : texte;
  return modele.replace(/\{(\w+)\}/g, (tout, cle) => (Object.hasOwn(valeurs, cle) ? valeurs[cle] : tout));
}
/** Un nombre déjà mis en forme : virgule en français, point en anglais. */
export const decimales = texte => (langue === 'fr' ? texte.replace('.', ',') : texte);

function traduirePage() {
  document.documentElement.lang = langue;
  const noeuds = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (noeuds.nextNode()) {
    const n = noeuds.currentNode, texte = n.data.trim();
    if (texte) n.data = n.data.replace(texte, () => t(texte));
  }
  for (const e of document.querySelectorAll('[aria-label]')) e.setAttribute('aria-label', t(e.getAttribute('aria-label')));
}
if (globalThis.document && langue !== 'fr') traduirePage();
