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
use wry::http::header::{CONTENT_SECURITY_POLICY, CONTENT_TYPE};
use wry::http::{Request, Response};
use wry::{WebContext, WebViewBuilder};
#[cfg(windows)]
use wry::WebViewBuilderExtWindows;

static UI: Dir = include_dir!("$CARGO_MANIFEST_DIR/ui");

/// WebView2 ne connaît pas `pilobrik://` : wry le remplace par cette adresse.
const ADRESSE: &str = if cfg!(windows) { "https://pilobrik.appli/" } else { "pilobrik://" };

/// Rien ne vient d'ailleurs que de l'appli. `pilobrik:` double 'self', que WebKit comprend mal hors du web.
/// L'empreinte est celle du seul script écrit dans index.html, l'importmap ; un test la vérifie.
const REGLES: &str = "default-src 'none'; script-src 'self' pilobrik: 'sha256-bOTuLwGFfc8CoMQBKbl5Z95OgnsBBL7XLN00KP5q1uc='; style-src 'self' pilobrik:; font-src 'self' pilobrik:; img-src 'self' pilobrik: data:; base-uri 'none'; form-action 'none'";

/// Ce que la page peut demander.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Demande {
    Pret,
    Connecter,
    Deconnecter,
    Cmd { v: i8, d: i8 },
    Garder { donnees: serde_json::Value },
    Exporter { texte: String },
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
    Response::builder().status(code).header(CONTENT_TYPE, genre).header(CONTENT_SECURITY_POLICY, REGLES).body(Cow::Borrowed(corps)).expect("réponse valide")
}

pub fn ouvrir() -> Result<(), Box<dyn std::error::Error>> {
    let boucle = EventLoopBuilder::<String>::with_user_event().build();
    donnees::reprendre();
    let langue = langue();
    #[cfg(target_os = "macos")]
    let menu = menu(langue == Some("en"))?;
    let adresse = format!("pilobrik://appli/index.html{}", langue.map_or(String::new(), |l| format!("?langue={l}")));

    let (ordres, recus) = mpsc::channel();
    let (vers_page, sortie) = (boucle.create_proxy(), ordres.clone());
    let mut fil = Some(std::thread::spawn(move || {
        let dire = move |n: Nouvelle| {
            let _ = vers_page.send_event(serde_json::to_string(&n).unwrap_or_default());
        };
        Pilote::new(RadioSysteme::new(sortie), Durees::default(), dire).tourner(recus)
    }));

    let fenetre = WindowBuilder::new()
        .with_title("Pilobrik")
        .with_inner_size(LogicalSize::new(1280.0, 820.0))
        .with_min_inner_size(LogicalSize::new(760.0, 560.0))
        .build(&boucle)?;

    let (demandes, vers_page) = (ordres.clone(), boucle.create_proxy());
    // Par défaut, WebView2 range son cache à côté du programme, où il n'a pas toujours le droit d'écrire.
    let cache = if cfg!(windows) { std::env::var_os("LOCALAPPDATA").map(|d| std::path::PathBuf::from(d).join("Pilobrik")) } else { None };
    let mut contexte = WebContext::new(cache);
    let vue = WebViewBuilder::new_with_web_context(&mut contexte);
    #[cfg(windows)]
    let vue = vue.with_https_scheme(true);
    let vue = vue
        .with_custom_protocol("pilobrik".into(), |_, requete| servir(&requete))
        .with_url(adresse)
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
                Ok(Demande::Exporter { texte }) => {
                    let resultat = donnees::exporter(&texte);
                    if let Err(e) = &resultat {
                        eprintln!("Journal non exporté : {e}");
                    }
                    let _ = vers_page.send_event(serde_json::json!({"type": "exporte", "reussi": resultat.is_ok()}).to_string());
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

/// La langue choisie dans les réglages, sinon celle du Mac. Sur Windows, la page connaît celle du système.
fn langue() -> Option<&'static str> {
    let choisie = donnees::fichier().and_then(|f| donnees::lire(&f)["langue"].as_str().map(String::from));
    match choisie.as_deref() {
        Some("fr") => return Some("fr"),
        Some("en") => return Some("en"),
        _ => {}
    }
    #[cfg(target_os = "macos")]
    return Some(match objc2_foundation::NSLocale::preferredLanguages().firstObject() {
        Some(l) if l.to_string().starts_with("fr") => "fr",
        _ => "en",
    });
    #[cfg(not(target_os = "macos"))]
    None
}

/// Sans menu, macOS n'offre ni Cmd+Q ni Cmd+C.
#[cfg(target_os = "macos")]
fn menu(anglais: bool) -> muda::Result<muda::Menu> {
    use muda::{Menu, PredefinedMenuItem as M, Submenu};
    let t = |fr: &'static str, en: &'static str| Some(if anglais { en } else { fr });
    let titre = |fr: &'static str, en: &'static str| if anglais { en } else { fr };
    let menu = Menu::new();
    let appli = Submenu::with_items("Pilobrik", true, &[&M::about(t("À propos de Pilobrik", "About Pilobrik"), None), &M::separator(), &M::hide(t("Masquer Pilobrik", "Hide Pilobrik")), &M::separator(), &M::quit(t("Quitter Pilobrik", "Quit Pilobrik"))])?;
    let edition = Submenu::with_items(titre("Édition", "Edit"), true, &[&M::cut(t("Couper", "Cut")), &M::copy(t("Copier", "Copy")), &M::paste(t("Coller", "Paste")), &M::select_all(t("Tout sélectionner", "Select All"))])?;
    let fenetre = Submenu::with_items(titre("Fenêtre", "Window"), true, &[&M::minimize(t("Réduire", "Minimize")), &M::fullscreen(t("Plein écran", "Full Screen"))])?;
    menu.append_items(&[&appli, &edition, &fenetre])?;
    menu.init_for_nsapp();
    Ok(menu)
}
