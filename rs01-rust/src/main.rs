//! Pilote RS.01 : une fenêtre Mac pour conduire la voiture CaDA.
//! L'interface (dossier `ui`) est embarquée dans le programme ; aucun serveur, aucun port ouvert.

mod donnees;
mod pilote;
mod protocole;

#[cfg(target_os = "macos")]
mod fenetre;
#[cfg(target_os = "macos")]
mod radio_mac;

#[cfg(target_os = "macos")]
fn main() {
    if let Err(e) = fenetre::ouvrir() {
        eprintln!("Impossible d'ouvrir la fenêtre : {e}");
        std::process::exit(1);
    }
}

#[cfg(not(target_os = "macos"))]
fn main() {
    eprintln!("Cette appli ne fonctionne que sur Mac. Sur Windows, utilise la version Python.");
}
