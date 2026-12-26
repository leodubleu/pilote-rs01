//! Bluetooth de Windows (WinRT).
//!
//! Windows réserve les listes de services, mais accepte les données « fabricant ». Il n'ajoute pas
//! les 3 octets « flags » habituels : 3 octets nuls remettent la trame à la place attendue.

use crate::pilote::{EtatRadio, Ordre, Radio};
use crate::protocole::{reponse, trame_a, Message, TAILLE_TRAME};
use std::sync::mpsc::Sender;
use std::time::{Duration, Instant};
use windows::core::Result;
use windows::Devices::Bluetooth::Advertisement::{
    BluetoothLEAdvertisement, BluetoothLEAdvertisementPublisher as Emetteur, BluetoothLEAdvertisementPublisherStatus as Etat, BluetoothLEAdvertisementReceivedEventArgs,
    BluetoothLEAdvertisementWatcher as Recepteur, BluetoothLEManufacturerData, BluetoothLEScanningMode,
};
use windows::Devices::Bluetooth::BluetoothAdapter;
use windows::Devices::Radios::RadioState;
use windows::Foundation::TypedEventHandler;
use windows::Storage::Streams::{DataReader, DataWriter, IBuffer};

/// Le même fabricant que l'appli CaDA d'Android.
const ID_FABRICANT: u16 = 0xC200;
const REMPLISSAGE: usize = 3;
/// Octets émis avant la trame, remplissage compris.
const DECALAGE: usize = 15;
const ATTENTE_ETAT: Duration = Duration::from_millis(300);
/// Listes de services 16 bits, incomplète et complète.
const LISTES_SERVICES: [u8; 2] = [0x02, 0x03];

pub struct RadioWindows {
    sortie: Sender<Ordre>,
    emetteur: Option<Emetteur>,
    recepteur: Option<Recepteur>,
    /// Certains adaptateurs ne tiennent pas deux annonces en même temps.
    une_a_la_fois: bool,
}

impl RadioWindows {
    pub fn new(sortie: Sender<Ordre>) -> Self {
        RadioWindows { sortie, emetteur: None, recepteur: None, une_a_la_fois: false }
    }

    /// La nouvelle trame part avant de couper l'ancienne, si l'adaptateur le permet.
    fn diffuser(&mut self, m: &Message) -> Result<Etat> {
        if self.une_a_la_fois {
            self.silence();
        }
        let (mut nouveau, mut etat) = demarrer(m)?;
        if etat != Etat::Started && self.emetteur.is_some() {
            let _ = nouveau.Stop();
            self.une_a_la_fois = true;
            self.silence();
            (nouveau, etat) = demarrer(m)?;
        }
        if let Some(ancien) = self.emetteur.replace(nouveau) {
            let _ = ancien.Stop();
        }
        Ok(etat)
    }

    fn panne(&self, message: &str, e: Option<windows::core::Error>) {
        let detail = e.map_or(String::new(), |e| format!(" ({e})"));
        let _ = self.sortie.send(Ordre::Panne(format!("{message}{detail}")));
    }
}

fn demarrer(m: &Message) -> Result<(Emetteur, Etat)> {
    let mut octets = [0; REMPLISSAGE + TAILLE_TRAME];
    octets[REMPLISSAGE..].copy_from_slice(&trame_a::<DECALAGE>(m));
    let w = DataWriter::new()?;
    w.WriteBytes(&octets)?;
    let annonce = BluetoothLEAdvertisement::new()?;
    annonce.ManufacturerData()?.Append(&BluetoothLEManufacturerData::Create(ID_FABRICANT, &w.DetachBuffer()?)?)?;
    let e = Emetteur::Create(&annonce)?;
    e.Start()?;
    let etat = attendre(&e, &[Etat::Started, Etat::Aborted])?;
    Ok((e, etat))
}

fn attendre(e: &Emetteur, voulus: &[Etat]) -> Result<Etat> {
    let fin = Instant::now() + ATTENTE_ETAT;
    loop {
        let etat = e.Status()?;
        if voulus.contains(&etat) || Instant::now() > fin {
            return Ok(etat);
        }
        std::thread::sleep(Duration::from_millis(5));
    }
}

fn octets(tampon: &IBuffer) -> Result<Vec<u8>> {
    let mut o = vec![0; tampon.Length()? as usize];
    DataReader::FromBuffer(tampon)?.ReadBytes(&mut o)?;
    Ok(o)
}

fn annonce_recue(recu: &BluetoothLEAdvertisementReceivedEventArgs, sortie: &Sender<Ordre>) -> Result<()> {
    let annonce = recu.Advertisement()?;
    for f in annonce.ManufacturerData()? {
        let mut o = f.CompanyId()?.to_le_bytes().to_vec();
        o.extend(octets(&f.Data()?)?);
        if reponse(&o).is_some() {
            let nom = annonce.LocalName().ok().map(|n| n.to_string()).filter(|n| !n.is_empty());
            let _ = sortie.send(Ordre::Fiche { nom, connectable: recu.IsConnectable().ok() });
        }
        let _ = sortie.send(Ordre::Annonce(o));
    }
    for genre in LISTES_SERVICES {
        for s in annonce.GetSectionsByType(genre)? {
            let _ = sortie.send(Ordre::Services(octets(&s.Data()?)?));
        }
    }
    Ok(())
}

fn bluetooth_allume() -> Result<bool> {
    let radio = BluetoothAdapter::GetDefaultAsync()?.join()?.GetRadioAsync()?.join()?;
    Ok(radio.State()? == RadioState::On)
}

impl Radio for RadioWindows {
    fn etat(&mut self) -> EtatRadio {
        match bluetooth_allume() {
            Ok(true) => EtatRadio::Prete,
            Ok(false) => EtatRadio::Refus("Le Bluetooth du PC est éteint. Allume-le puis réessaie."),
            Err(_) => EtatRadio::Refus("Windows ne trouve pas d'adaptateur Bluetooth sur ce PC."),
        }
    }

    fn ecouter(&mut self, oui: bool) {
        if let Some(r) = self.recepteur.take() {
            let _ = r.Stop();
        }
        if !oui {
            return;
        }
        let sortie = self.sortie.clone();
        let lancer = || -> Result<Recepteur> {
            let r = Recepteur::new()?;
            r.SetScanningMode(BluetoothLEScanningMode::Active)?;
            r.Received(&TypedEventHandler::new(move |_, recu: windows::core::Ref<BluetoothLEAdvertisementReceivedEventArgs>| {
                // Une annonce illisible d'un autre appareil ne doit pas couper l'écoute.
                let _ = annonce_recue(recu.ok()?, &sortie);
                Ok(())
            }))?;
            r.Start()?;
            Ok(r)
        };
        match lancer() {
            Ok(r) => self.recepteur = Some(r),
            Err(e) => self.panne("Windows n'arrive pas à écouter en Bluetooth.", Some(e)),
        }
    }

    fn emettre(&mut self, m: &Message) {
        match self.diffuser(m) {
            Ok(Etat::Aborted) => self.panne("Windows n'arrive pas à émettre. Vérifie que le Bluetooth est allumé ; sinon, cet adaptateur ne sait pas diffuser en Bluetooth LE.", None),
            Ok(_) => {}
            Err(e) => self.panne("Windows refuse d'émettre en Bluetooth.", Some(e)),
        }
    }

    fn silence(&mut self) {
        if let Some(e) = self.emetteur.take() {
            let _ = e.Stop();
            let _ = attendre(&e, &[Etat::Stopped, Etat::Aborted]);
        }
    }
}
