//! Réglages et mesures, dans ~/Library/Application Support/Pilote RS01/donnees.json (%APPDATA%\Pilote RS01 sur Windows).

use serde_json::Value;
use std::path::PathBuf;
use std::{fs, io};

pub fn fichier() -> Option<PathBuf> {
    let dossier = if cfg!(windows) {
        PathBuf::from(std::env::var_os("APPDATA")?)
    } else {
        PathBuf::from(std::env::var_os("HOME")?).join("Library/Application Support")
    };
    Some(dossier.join("Pilote RS01/donnees.json"))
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
