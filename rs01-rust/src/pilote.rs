//! Appelle la voiture, lui transmet les commandes de la page et coupe les gaz au moindre doute.
//! Tout se passe sur un seul fil, qui reçoit les ordres et les annonces Bluetooth par un canal.

use crate::protocole::{autre_generation, commande, reponse, vient_du_telephone, Adresse, Message, APPEL};
use serde::Serialize;
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};

pub enum Ordre {
    Connecter,
    Deconnecter,
    Commander { vitesse: i8, direction: i8 },
    /// Données « fabricant » d'une annonce reçue.
    Annonce(Vec<u8>),
    /// Ce que la voiture annonce d'elle-même : nom, et si elle accepte une vraie connexion.
    Fiche { nom: Option<String>, connectable: Option<bool> },
    /// Liste de services 16 bits reçue, à plat : la façon d'émettre d'un iPhone.
    Services(Vec<u8>),
    /// La radio n'arrive plus à émettre ou à écouter.
    #[cfg_attr(target_os = "macos", allow(dead_code))]
    Panne(String),
    Quitter,
}

pub enum EtatRadio {
    /// Windows répond tout de suite ; seul macOS fait attendre une autorisation.
    #[cfg_attr(windows, expect(dead_code))]
    Attente,
    Prete,
    Refus(&'static str),
}

pub trait Radio {
    fn etat(&mut self) -> EtatRadio;
    fn ecouter(&mut self, oui: bool);
    fn emettre(&mut self, message: &Message);
    fn silence(&mut self);
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum Nouvelle {
    Etat { statut: &'static str, message: String },
    Journal { ligne: String },
    /// Ce que la voiture annonce d'elle-même ; la page en fait une phrase.
    Fiche { nom: Option<String>, connectable: Option<bool> },
}

#[derive(Clone, Copy)]
pub struct Durees {
    pub autorisation: Duration,
    /// Écoute avant d'appeler, pour repérer un téléphone qui pilote déjà.
    pub verification: Duration,
    pub appel: Duration,
    /// Voiture muette : liaison perdue.
    pub perte: Duration,
    /// Page muette : point mort.
    pub securite: Duration,
    pub entre_envois: Duration,
    pub arret: Duration,
}

impl Default for Durees {
    fn default() -> Self {
        let ms = Duration::from_millis;
        Durees { autorisation: ms(30_000), verification: ms(1_500), appel: ms(15_000), perte: ms(4_000), securite: ms(500), entre_envois: ms(60), arret: ms(400) }
    }
}

enum Phase {
    Repos,
    Autorisation(Instant),
    Verification(Instant),
    Appel(Instant),
    Conduite(Adresse),
}

pub struct Pilote<R: Radio, F: Fn(Nouvelle)> {
    radio: R,
    dire: F,
    durees: Durees,
    phase: Phase,
    voulu: (i8, i8),
    vu: Instant,
    envoye: Option<(i8, i8)>,
    dernier_envoi: Instant,
    reponse: Option<(Adresse, Instant)>,
    telephone: bool,
    /// Une CaDA d'une autre génération s'est annoncée.
    autre: bool,
    fiche: Option<Nouvelle>,
}

impl<R: Radio, F: Fn(Nouvelle)> Pilote<R, F> {
    pub fn new(radio: R, durees: Durees, dire: F) -> Self {
        let t = Instant::now();
        Pilote { radio, dire, durees, phase: Phase::Repos, voulu: (0, 0), vu: t, envoye: None, dernier_envoi: t, reponse: None, telephone: false, autre: false, fiche: None }
    }

    /// Tourne jusqu'à `Quitter`, ou jusqu'à la disparition de l'autre bout du canal.
    pub fn tourner(mut self, ordres: Receiver<Ordre>) {
        loop {
            let attente = if matches!(self.phase, Phase::Repos) { Duration::from_secs(3600) } else { Duration::from_millis(20) };
            match ordres.recv_timeout(attente) {
                Ok(Ordre::Quitter) | Err(RecvTimeoutError::Disconnected) => return self.arreter(),
                Ok(o) => {
                    self.recevoir(o);
                    // On vide la file : seule la dernière commande compte.
                    while let Ok(o) = ordres.try_recv() {
                        if matches!(o, Ordre::Quitter) {
                            return self.arreter();
                        }
                        self.recevoir(o);
                    }
                }
                Err(RecvTimeoutError::Timeout) => {}
            }
            self.avancer();
        }
    }

    fn recevoir(&mut self, ordre: Ordre) {
        match ordre {
            Ordre::Connecter if matches!(self.phase, Phase::Repos) => {
                self.phase = Phase::Autorisation(Instant::now());
                self.statut("recherche", "");
            }
            Ordre::Deconnecter if !matches!(self.phase, Phase::Repos) => {
                self.arreter();
                self.statut("deconnecte", "");
            }
            Ordre::Commander { vitesse, direction } => {
                self.voulu = (vitesse, direction);
                self.vu = Instant::now();
            }
            Ordre::Annonce(d) => {
                if let Some(a) = reponse(&d) {
                    self.reponse = Some((a, Instant::now()));
                } else if !self.autre && autre_generation(&d) {
                    self.autre = true;
                    self.noter(format!("autre voiture {}", hexa(&d)));
                }
            }
            Ordre::Fiche { nom, connectable } => {
                let fiche = Nouvelle::Fiche { nom, connectable };
                if self.fiche.as_ref() != Some(&fiche) {
                    self.noter(format!("fiche {fiche:?}"));
                    (self.dire)(fiche.clone());
                    self.fiche = Some(fiche);
                }
            }
            Ordre::Panne(raison) if !matches!(self.phase, Phase::Repos) => self.echouer(&raison),
            Ordre::Services(d) => self.telephone |= vient_du_telephone(&d),
            _ => {}
        }
    }

    fn avancer(&mut self) {
        let t = Instant::now();
        match self.phase {
            Phase::Repos => {}
            Phase::Autorisation(debut) => match self.radio.etat() {
                EtatRadio::Prete => {
                    self.telephone = false;
                    self.autre = false;
                    self.radio.ecouter(true);
                    self.phase = Phase::Verification(t);
                }
                EtatRadio::Refus(raison) => self.echouer(raison),
                EtatRadio::Attente if t - debut > self.durees.autorisation => {
                    self.echouer("Le Bluetooth de l'ordinateur ne répond pas. As-tu accepté la demande d'autorisation ?")
                }
                EtatRadio::Attente => {}
            },
            Phase::Verification(debut) => {
                // La voiture répond aussi à l'iPhone : tant qu'il émet, on ne prouve rien.
                if self.telephone {
                    self.echouer("L'appli CaDA de l'iPhone émet encore, et la voiture lui obéit à elle. Ferme-la complètement, puis réessaie.");
                } else if t - debut > self.durees.verification {
                    self.appeler();
                }
            }
            Phase::Appel(debut) => {
                if let Some((adresse, _)) = self.reponse {
                    self.voulu = (0, 0);
                    self.envoye = None;
                    self.phase = Phase::Conduite(adresse);
                    self.statut("connecte", &adresse.to_string());
                } else if t - debut > self.durees.appel && self.autre {
                    self.echouer("Voiture CaDA non reconnue : elle ne parle pas comme la RS.01, et Pilobrik ne sait pas encore la piloter. Pour aider, exporte le journal dans Réglages > Débogage.");
                } else if t - debut > self.durees.appel {
                    self.echouer("La voiture ne répond pas. Éteins-la, rallume-la tout près, appli CaDA fermée et télécommande éteinte, puis réessaie. Si ce n'est pas une RS.01, elle n'est peut-être pas prise en charge.");
                }
            }
            Phase::Conduite(adresse) => {
                if self.reponse.is_none_or(|(_, quand)| t.saturating_duration_since(quand) > self.durees.perte) {
                    self.statut("recherche", "Liaison perdue, je rappelle la voiture…");
                    return self.appeler();
                }
                let voulu = if t.saturating_duration_since(self.vu) > self.durees.securite { (0, 0) } else { self.voulu };
                if self.envoye != Some(voulu) && (self.envoye.is_none() || t - self.dernier_envoi >= self.durees.entre_envois) {
                    self.envoyer(&commande(adresse, voulu.0, voulu.1));
                    self.envoye = Some(voulu);
                    self.dernier_envoi = t;
                }
            }
        }
    }

    fn appeler(&mut self) {
        self.reponse = None;
        self.envoyer(&APPEL);
        self.phase = Phase::Appel(Instant::now());
    }

    fn envoyer(&mut self, m: &Message) {
        self.noter(format!("envoi {}", hexa(m)));
        self.radio.emettre(m);
    }

    /// Point mort, puis silence radio.
    fn arreter(&mut self) {
        if let Phase::Conduite(adresse) = self.phase {
            self.envoyer(&commande(adresse, 0, 0));
            std::thread::sleep(self.durees.arret);
        }
        if !matches!(self.phase, Phase::Repos | Phase::Autorisation(_)) {
            self.radio.silence();
            self.radio.ecouter(false);
        }
        self.phase = Phase::Repos;
    }

    fn echouer(&mut self, raison: &str) {
        self.arreter();
        self.statut("erreur", raison);
    }

    fn statut(&self, statut: &'static str, message: &str) {
        self.noter(format!("état : {statut} {message}"));
        (self.dire)(Nouvelle::Etat { statut, message: message.into() });
    }

    fn noter(&self, ligne: String) {
        (self.dire)(Nouvelle::Journal { ligne });
    }
}

fn hexa(octets: &[u8]) -> String {
    octets.iter().map(|o| format!("{o:02x}")).collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::protocole::trame;
    use std::sync::{mpsc, Arc, Mutex};

    const A: Adresse = Adresse([0x34, 0x38, 0x07]);

    /// Une voiture qui répond comme la vraie : muette tant qu'on ne l'a pas appelée.
    #[derive(Clone, Default)]
    struct Fausse {
        recus: Arc<Mutex<Vec<[u8; 26]>>>,
        silences: Arc<Mutex<u32>>,
    }
    impl Radio for Fausse {
        fn etat(&mut self) -> EtatRadio { EtatRadio::Prete }
        fn ecouter(&mut self, _: bool) {}
        fn emettre(&mut self, m: &Message) { self.recus.lock().unwrap().push(trame(m)) }
        fn silence(&mut self) { *self.silences.lock().unwrap() += 1 }
    }
    impl Fausse {
        fn dernier(&self) -> [u8; 26] { *self.recus.lock().unwrap().last().unwrap() }
        fn repondre(&self, tx: &mpsc::Sender<Ordre>, appel: bool) {
            let (x, y) = if appel { (0x5C, 0xA5) } else { (0x72, 0x7D) };
            tx.send(Ordre::Annonce(vec![0xF0, 0xFF, x, 0x0E, 0x07, 0x83, 0x34, 0x38, 0x07, 0x0E, y])).unwrap();
        }
    }
    fn dormir(ms: u64) { std::thread::sleep(Duration::from_millis(ms)) }

    type Essai = (mpsc::Sender<Ordre>, Fausse, Arc<Mutex<Vec<String>>>, std::thread::JoinHandle<()>);
    fn lancer() -> Essai {
        let (tx, rx) = mpsc::channel();
        let (radio, statuts) = (Fausse::default(), Arc::new(Mutex::new(vec![])));
        let (r, s) = (radio.clone(), statuts.clone());
        let ms = Duration::from_millis;
        let durees = Durees { autorisation: ms(500), verification: ms(60), appel: ms(300), perte: ms(400), securite: ms(150), entre_envois: ms(10), arret: ms(5) };
        let fil = std::thread::spawn(move || {
            Pilote::new(r, durees, move |n| if let Nouvelle::Etat { statut, .. } = n { s.lock().unwrap().push(statut.into()) }).tourner(rx)
        });
        (tx, radio, statuts, fil)
    }

    #[test]
    fn conduite_securite_et_arret() {
        let (tx, radio, statuts, fil) = lancer();
        tx.send(Ordre::Connecter).unwrap();
        dormir(150);
        assert_eq!(radio.dernier(), trame(&APPEL));
        radio.repondre(&tx, true);
        dormir(60);
        tx.send(Ordre::Commander { vitesse: 7, direction: -7 }).unwrap();
        dormir(60);
        assert_eq!(radio.dernier(), trame(&commande(A, 7, -7)));
        dormir(200); // la page se tait : point mort
        assert_eq!(radio.dernier(), trame(&commande(A, 0, 0)));
        tx.send(Ordre::Commander { vitesse: 5, direction: 0 }).unwrap();
        radio.repondre(&tx, false);
        dormir(50);
        tx.send(Ordre::Quitter).unwrap();
        fil.join().unwrap();
        assert_eq!(radio.dernier(), trame(&commande(A, 0, 0)));
        assert_eq!(*radio.silences.lock().unwrap(), 1);
        assert_eq!(*statuts.lock().unwrap(), ["recherche", "connecte"]);
    }

    #[test]
    fn voiture_d_une_autre_generation() {
        let (tx, rx) = mpsc::channel();
        let messages = Arc::new(Mutex::new(vec![]));
        let (m, ms) = (messages.clone(), Duration::from_millis);
        let durees = Durees { verification: ms(20), appel: ms(150), ..Durees::default() };
        std::thread::spawn(move || {
            Pilote::new(Fausse::default(), durees, move |n| if let Nouvelle::Etat { message, .. } = n { m.lock().unwrap().push(message) }).tourner(rx)
        });
        tx.send(Ordre::Connecter).unwrap();
        dormir(60);
        let mut annonce = vec![0; 16];
        annonce[..3].copy_from_slice(&[0xAA, 0x11, 0x11]);
        tx.send(Ordre::Annonce(annonce)).unwrap();
        dormir(300);
        assert!(messages.lock().unwrap().last().unwrap().starts_with("Voiture CaDA non reconnue"));
    }

    #[test]
    fn panne_de_radio() {
        let (tx, radio, statuts, _fil) = lancer();
        tx.send(Ordre::Panne("au repos, sans effet".into())).unwrap();
        tx.send(Ordre::Connecter).unwrap();
        dormir(120);
        tx.send(Ordre::Panne("plus de Bluetooth".into())).unwrap();
        dormir(60);
        assert_eq!(*statuts.lock().unwrap(), ["recherche", "erreur"]);
        assert_eq!(*radio.silences.lock().unwrap(), 1);
    }

    #[test]
    fn liaison_perdue_puis_retrouvee() {
        let (tx, radio, statuts, _fil) = lancer();
        tx.send(Ordre::Connecter).unwrap();
        dormir(120);
        radio.repondre(&tx, true);
        dormir(520);
        assert_eq!(radio.dernier(), trame(&APPEL));
        radio.repondre(&tx, true);
        dormir(60);
        assert_eq!(*statuts.lock().unwrap(), ["recherche", "connecte", "recherche", "connecte"]);
    }

    #[test]
    fn telephone_actif_puis_voiture_absente() {
        let (tx, radio, statuts, _fil) = lancer();
        tx.send(Ordre::Connecter).unwrap();
        dormir(30);
        tx.send(Ordre::Services(trame(&commande(A, 0, 0)).to_vec())).unwrap();
        dormir(80);
        assert_eq!(*statuts.lock().unwrap(), ["recherche", "erreur"]);
        assert!(radio.recus.lock().unwrap().is_empty());
        tx.send(Ordre::Connecter).unwrap();
        dormir(500);
        assert_eq!(*statuts.lock().unwrap(), ["recherche", "erreur", "recherche", "erreur"]);
    }
}
