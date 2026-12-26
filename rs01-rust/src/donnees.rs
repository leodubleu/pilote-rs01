//! Réglages et mesures, dans ~/Library/Application Support/Pilobrik/donnees.json (%APPDATA%\Pilobrik sur Windows).

use serde_json::Value;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use std::io::Write;
use std::{fs, io};

/// Le nom de l'appli avant la v2.4.
const ANCIEN_NOM: &str = "Pilote RS01";
const JOURNAL_MAX: usize = 200_000;

pub fn fichier() -> Option<PathBuf> {
    Some(dossier()?.join("Pilobrik/donnees.json"))
}

fn dossier() -> Option<PathBuf> {
    Some(if cfg!(windows) {
        PathBuf::from(std::env::var_os("APPDATA")?)
    } else {
        PathBuf::from(std::env::var_os("HOME")?).join("Library/Application Support")
    })
}

/// Reprend les réglages, circuits et records d'avant le changement de nom. L'ancien fichier reste en place.
pub fn reprendre() {
    let Some(d) = dossier() else { return };
    if let Err(e) = reprendre_dans(&d) {
        eprintln!("Anciens réglages non repris : {e}");
    }
}

fn reprendre_dans(d: &Path) -> io::Result<()> {
    let (ancien, neuf) = (d.join(ANCIEN_NOM).join("donnees.json"), d.join("Pilobrik/donnees.json"));
    if neuf.exists() || !ancien.exists() {
        return Ok(());
    }
    match lire(&ancien) {
        Value::Null => Ok(()),
        v => ecrire(&neuf, &v),
    }
}

/// Enregistre le journal dans Téléchargements, sans jamais écraser un fichier.
pub fn exporter(journal: &str) -> io::Result<()> {
    let maison = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).ok_or(io::ErrorKind::NotFound)?;
    exporter_dans(&PathBuf::from(maison).join("Downloads"), journal)
}

fn exporter_dans(d: &Path, journal: &str) -> io::Result<()> {
    if journal.len() > JOURNAL_MAX {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let quand = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |t| t.as_millis());
    let mut f = fs::File::create_new(d.join(format!("Pilobrik-journal-{quand}.txt")))?;
    write!(f, "Pilobrik {} ({} {})\n\n{journal}", env!("CARGO_PKG_VERSION"), std::env::consts::OS, std::env::consts::ARCH)
}

pub fn lire(f: &PathBuf) -> Value {
    fs::read(f).ok().and_then(|o| serde_json::from_slice(&o).ok()).filter(Value::is_object).unwrap_or(Value::Null)
}

/// Passe par un fichier provisoire : une coupure ne laisse jamais un fichier à moitié écrit.
pub fn ecrire(f: &PathBuf, v: &Value) -> io::Result<()> {
    if let Some(d) = f.parent() {
        fs::create_dir_all(d)?;
    }
    let provisoire = f.with_extension("tmp");
    fs::write(&provisoire, serde_json::to_vec_pretty(v)?)?;
    fs::rename(provisoire, f)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn changement_de_nom() {
        let d = std::env::temp_dir().join(format!("pilobrik-nom-{}", std::process::id()));
        let (ancien, neuf) = (d.join("Pilote RS01/donnees.json"), d.join("Pilobrik/donnees.json"));
        reprendre_dans(&d).unwrap();
        assert!(!neuf.exists());
        let v = serde_json::json!({"circuits": [1], "records": {"a": 2}});
        ecrire(&ancien, &v).unwrap();
        reprendre_dans(&d).unwrap();
        assert_eq!((lire(&neuf), lire(&ancien)), (v.clone(), v));
        let recent = serde_json::json!({"mode": 3});
        ecrire(&neuf, &recent).unwrap();
        reprendre_dans(&d).unwrap(); // ne revient jamais en arrière
        assert_eq!(lire(&neuf), recent);
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn export_du_journal() {
        let d = std::env::temp_dir().join(format!("pilobrik-journal-{}", std::process::id()));
        assert!(exporter_dans(&d, "x").is_err()); // dossier absent
        fs::create_dir_all(&d).unwrap();
        exporter_dans(&d, "envoi a5").unwrap();
        let f = fs::read_dir(&d).unwrap().next().unwrap().unwrap().path();
        assert!(fs::read_to_string(f).unwrap().ends_with("envoi a5"));
        assert!(exporter_dans(&d, &"x".repeat(JOURNAL_MAX + 1)).is_err());
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn aller_retour() {
        let f = std::env::temp_dir().join(format!("rs01-{}/d.json", std::process::id()));
        assert_eq!(lire(&f), Value::Null);
        let v = serde_json::json!({"mesures": {"4": [27.5, 58.5]}});
        ecrire(&f, &v).unwrap();
        assert_eq!(lire(&f), v);
        fs::write(&f, "[1").unwrap();
        assert_eq!(lire(&f), Value::Null);
        fs::remove_dir_all(f.parent().unwrap()).unwrap();
    }
}
