//! Pilote RS.01 : une fenêtre Mac ou Windows pour conduire la voiture CaDA.
//! L'interface (dossier `ui`) est embarquée dans le programme ; aucun serveur, aucun port ouvert.

// Sans ceci, Windows ouvre une console noire derrière la fenêtre.
#![cfg_attr(windows, windows_subsystem = "windows")]

mod donnees;
mod pilote;
mod protocole;

#[cfg(any(target_os = "macos", windows))]
mod fenetre;
#[cfg(target_os = "macos")]
mod radio_mac;
#[cfg(windows)]
mod radio_windows;

#[cfg(any(target_os = "macos", windows))]
fn main() {
    if let Err(e) = fenetre::ouvrir() {
        eprintln!("Impossible d'ouvrir la fenêtre : {e}");
        std::process::exit(1);
    }
}

#[cfg(not(any(target_os = "macos", windows)))]
fn main() {
    eprintln!("Cette appli ne fonctionne que sur Mac et Windows.");
}
