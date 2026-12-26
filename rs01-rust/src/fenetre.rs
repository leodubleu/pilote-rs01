//! La fenêtre : une vue web du système qui affiche l'interface embarquée.

use crate::donnees;
use crate::pilote::{Durees, Nouvelle, Ordre, Pilote};
#[cfg(target_os = "macos")]
use crate::radio_mac::RadioMac as RadioSysteme;
#[cfg(windows)]
use crate::radio_windows::RadioWindows as RadioSysteme;
use include_dir::{include_dir, Dir};
use serde::Deserialize;
use std::borrow::Cow;
use std::sync::mpsc;
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use wry::http::{header::CONTENT_TYPE, Request, Response};
use wry::{WebContext, WebViewBuilder};
#[cfg(windows)]
use wry::WebViewBuilderExtWindows;

static UI: Dir = include_dir!("$CARGO_MANIFEST_DIR/ui");

/// WebView2 ne connaît pas `rs01://` : wry le remplace par cette adresse.
const ADRESSE: &str = if cfg!(windows) { "https://rs01.appli/" } else { "rs01://" };

/// Ce que la page peut demander.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Demande {
    Pret,
    Connecter,
    Deconnecter,
    Cmd { v: i8, d: i8 },
    Garder { donnees: serde_json::Value },
}

fn servir(requete: &Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let chemin = requete.uri().path().trim_start_matches('/');
    let chemin = if chemin.is_empty() { "index.html" } else { chemin };
    let genre = match chemin.rsplit('.').next() {
        Some("html") => "text/html; charset=utf-8",
        Some("js") => "text/javascript",
        Some("css") => "text/css",
        Some("jpg") => "image/jpeg",
        Some("woff2") => "font/woff2",
        _ => "text/plain; charset=utf-8",
    };
    let (code, corps) = UI.get_file(chemin).map_or((404, &b""[..]), |f| (200, f.contents()));
    Response::builder().status(code).header(CONTENT_TYPE, genre).body(Cow::Borrowed(corps)).expect("réponse valide")
}

pub fn ouvrir() -> Result<(), Box<dyn std::error::Error>> {
    let boucle = EventLoopBuilder::<String>::with_user_event().build();
    #[cfg(target_os = "macos")]
    let menu = menu()?;

    let (ordres, recus) = mpsc::channel();
    let (vers_page, sortie) = (boucle.create_proxy(), ordres.clone());
    let mut fil = Some(std::thread::spawn(move || {
        let dire = move |n: Nouvelle| {
            let _ = vers_page.send_event(serde_json::to_string(&n).unwrap_or_default());
        };
        Pilote::new(RadioSysteme::new(sortie), Durees::default(), dire).tourner(recus)
    }));

    let fenetre = WindowBuilder::new()
        .with_title("Pilote RS.01")
        .with_inner_size(LogicalSize::new(1280.0, 820.0))
        .with_min_inner_size(LogicalSize::new(760.0, 560.0))
        .build(&boucle)?;

    let (demandes, vers_page) = (ordres.clone(), boucle.create_proxy());
    // Par défaut, WebView2 range son cache à côté du programme, où il n'a pas toujours le droit d'écrire.
    let cache = if cfg!(windows) { std::env::var_os("LOCALAPPDATA").map(|d| std::path::PathBuf::from(d).join("Pilote RS01")) } else { None };
    let mut contexte = WebContext::new(cache);
    let vue = WebViewBuilder::new_with_web_context(&mut contexte);
    #[cfg(windows)]
    let vue = vue.with_https_scheme(true);
    let vue = vue
        .with_custom_protocol("rs01".into(), |_, requete| servir(&requete))
        .with_url("rs01://appli/index.html")
        .with_navigation_handler(|adresse| adresse.starts_with(ADRESSE))
        .with_background_color((217, 203, 180, 255))
        .with_ipc_handler(move |requete| {
            let ordre = match serde_json::from_str(requete.body()) {
                Ok(Demande::Connecter) => Ordre::Connecter,
                Ok(Demande::Deconnecter) => Ordre::Deconnecter,
                Ok(Demande::Cmd { v, d }) => Ordre::Commander { vitesse: v, direction: d },
                Ok(Demande::Garder { donnees }) => {
                    if let Some(f) = donnees::fichier() {
                        if let Err(e) = donnees::ecrire(&f, &donnees) {
                            eprintln!("Réglages non enregistrés : {e}");
                        }
                    }
                    return;
                }
                Ok(Demande::Pret) => {
                    let lues = donnees::fichier().map_or(serde_json::Value::Null, |f| donnees::lire(&f));
                    let _ = vers_page.send_event(serde_json::json!({"type": "donnees", "donnees": lues}).to_string());
                    return;
                }
                Err(_) => return,
            };
            let _ = demandes.send(ordre);
        })
        .build(&fenetre)?;

    boucle.run(move |evenement, _, suite| {
        *suite = ControlFlow::Wait;
        #[cfg(target_os = "macos")]
        let _ = &menu; // le menu doit vivre aussi longtemps que l'appli
        match evenement {
            Event::UserEvent(json) => {
                let _ = vue.evaluate_script(&format!("window.recevoir?.({json})"));
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *suite = ControlFlow::Exit,
            Event::LoopDestroyed => {
                // Le pilote met la voiture au point mort avant de rendre la main.
                let _ = ordres.send(Ordre::Quitter);
                if let Some(f) = fil.take() {
                    let _ = f.join();
                }
            }
            _ => {}
        }
    })
}

/// Sans menu, macOS n'offre ni Cmd+Q ni Cmd+C.
#[cfg(target_os = "macos")]
fn menu() -> muda::Result<muda::Menu> {
    use muda::{Menu, PredefinedMenuItem as M, Submenu};
    let menu = Menu::new();
    let appli = Submenu::with_items("Pilote RS.01", true, &[&M::about(Some("À propos de Pilote RS.01"), None), &M::separator(), &M::hide(Some("Masquer Pilote RS.01")), &M::separator(), &M::quit(Some("Quitter Pilote RS.01"))])?;
    let edition = Submenu::with_items("Édition", true, &[&M::cut(Some("Couper")), &M::copy(Some("Copier")), &M::paste(Some("Coller")), &M::select_all(Some("Tout sélectionner"))])?;
    let fenetre = Submenu::with_items("Fenêtre", true, &[&M::minimize(Some("Réduire")), &M::fullscreen(Some("Plein écran"))])?;
    menu.append_items(&[&appli, &edition, &fenetre])?;
    menu.init_for_nsapp();
    Ok(menu)
}
