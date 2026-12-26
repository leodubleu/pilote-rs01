//! Bluetooth de macOS (CoreBluetooth).
//!
//! macOS interdit de diffuser des données « fabricant ». Comme l'appli iPhone, on passe par une
//! liste d'identifiants de services 16 bits : les octets partent dans l'air au même endroit.

use crate::pilote::{EtatRadio, Ordre, Radio};
use crate::protocole::{reponse, trame, Message};
use dispatch2::{DispatchQueue, DispatchRetained};
use objc2::rc::Retained;
use objc2::runtime::{AnyObject, ProtocolObject};
use objc2::{define_class, msg_send, AllocAnyThread, DefinedClass};
use objc2_core_bluetooth::{
    CBAdvertisementDataIsConnectable, CBAdvertisementDataLocalNameKey, CBAdvertisementDataManufacturerDataKey, CBAdvertisementDataServiceUUIDsKey, CBCentralManager,
    CBCentralManagerDelegate, CBCentralManagerScanOptionAllowDuplicatesKey, CBManagerState,
    CBPeripheral, CBPeripheralManager, CBPeripheralManagerDelegate, CBUUID,
};
use objc2_foundation::{NSArray, NSData, NSDictionary, NSNumber, NSObject, NSObjectProtocol, NSString};
use std::sync::mpsc::Sender;

define_class!(
    // SAFETY: NSObject n'impose rien à ses sous-classes, et celle-ci n'a pas de Drop.
    #[unsafe(super(NSObject))]
    #[name = "PilobrikDelegue"]
    #[ivars = Sender<Ordre>]
    struct Delegue;

    unsafe impl NSObjectProtocol for Delegue {}

    unsafe impl CBPeripheralManagerDelegate for Delegue {
        #[unsafe(method(peripheralManagerDidUpdateState:))]
        fn peripheral_etat(&self, _: &CBPeripheralManager) {}
    }

    unsafe impl CBCentralManagerDelegate for Delegue {
        #[unsafe(method(centralManagerDidUpdateState:))]
        fn central_etat(&self, _: &CBCentralManager) {}

        #[unsafe(method(centralManager:didDiscoverPeripheral:advertisementData:RSSI:))]
        fn annonce(&self, _: &CBCentralManager, _: &CBPeripheral, donnees: &NSDictionary<NSString, AnyObject>, _: &NSNumber) {
            // SAFETY: ces clés sont des constantes de CoreBluetooth.
            let (fabricant, services) = unsafe { (CBAdvertisementDataManufacturerDataKey, CBAdvertisementDataServiceUUIDsKey) };
            if let Some(d) = donnees.objectForKey(fabricant).and_then(|o| o.downcast::<NSData>().ok()) {
                let octets = d.to_vec();
                if reponse(&octets).is_some() {
                    // SAFETY: ces clés sont des constantes de CoreBluetooth.
                    let (cle_nom, cle_connexion) = unsafe { (CBAdvertisementDataLocalNameKey, CBAdvertisementDataIsConnectable) };
                    let nom = donnees.objectForKey(cle_nom).and_then(|o| o.downcast::<NSString>().ok()).map(|n| n.to_string());
                    let connectable = donnees.objectForKey(cle_connexion).and_then(|o| o.downcast::<NSNumber>().ok()).map(|n| n.as_bool());
                    let _ = self.ivars().send(Ordre::Fiche { nom, connectable });
                }
                let _ = self.ivars().send(Ordre::Annonce(octets));
            }
            if let Some(liste) = donnees.objectForKey(services).and_then(|o| o.downcast::<NSArray>().ok()) {
                if liste.count() >= 10 {
                    let mut octets = Vec::with_capacity(26);
                    for o in liste.iter() {
                        let Ok(id) = o.downcast::<CBUUID>() else { return };
                        // SAFETY: simple lecture.
                        let d = unsafe { id.data() }.to_vec();
                        let [haut, bas] = d[..] else { return };
                        octets.extend([bas, haut]);
                    }
                    let _ = self.ivars().send(Ordre::Services(octets));
                }
            }
        }
    }
);

pub struct RadioMac {
    sortie: Sender<Ordre>,
    ouverte: Option<Ouverte>,
}

struct Ouverte {
    emetteur: Retained<CBPeripheralManager>,
    recepteur: Retained<CBCentralManager>,
    // Les gestionnaires ne retiennent pas leur délégué : on le garde en vie ici.
    _delegue: Retained<Delegue>,
    _file: DispatchRetained<DispatchQueue>,
}

impl RadioMac {
    pub fn new(sortie: Sender<Ordre>) -> Self {
        RadioMac { sortie, ouverte: None }
    }

    /// Créer les gestionnaires déclenche la demande d'autorisation : on attend la première connexion.
    fn ouvrir(&mut self) -> &Ouverte {
        self.ouverte.get_or_insert_with(|| {
            let this = Delegue::alloc().set_ivars(self.sortie.clone());
            // SAFETY: init de NSObject.
            let delegue: Retained<Delegue> = unsafe { msg_send![super(this), init] };
            let file = DispatchQueue::new("fr.pilobrik.bluetooth", None);
            // SAFETY: le délégué et la file vivent aussi longtemps que les gestionnaires.
            let (emetteur, recepteur) = unsafe {
                (
                    CBPeripheralManager::initWithDelegate_queue(CBPeripheralManager::alloc(), Some(ProtocolObject::from_ref(&*delegue)), Some(&file)),
                    CBCentralManager::initWithDelegate_queue(CBCentralManager::alloc(), Some(ProtocolObject::from_ref(&*delegue)), Some(&file)),
                )
            };
            Ouverte { emetteur, recepteur, _delegue: delegue, _file: file }
        })
    }
}

impl Radio for RadioMac {
    fn etat(&mut self) -> EtatRadio {
        let o = self.ouvrir();
        // SAFETY: simple lecture.
        let etats = unsafe { [o.emetteur.state(), o.recepteur.state()] };
        if etats.iter().all(|e| *e == CBManagerState::PoweredOn) {
            EtatRadio::Prete
        } else if etats.contains(&CBManagerState::Unauthorized) {
            EtatRadio::Refus("macOS bloque le Bluetooth. Va dans Réglages Système > Confidentialité et sécurité > Bluetooth, autorise Pilobrik, puis relance l'appli.")
        } else if etats.contains(&CBManagerState::PoweredOff) {
            EtatRadio::Refus("Le Bluetooth du Mac est éteint. Allume-le puis réessaie.")
        } else if etats.contains(&CBManagerState::Unsupported) {
            EtatRadio::Refus("Ce Mac ne sait pas émettre en Bluetooth LE.")
        } else {
            EtatRadio::Attente
        }
    }

    fn ecouter(&mut self, oui: bool) {
        let o = self.ouvrir();
        // SAFETY: la valeur de l'option est bien un booléen NSNumber.
        unsafe {
            if oui {
                let repetitions = NSNumber::new_bool(true);
                let options = NSDictionary::<NSString, AnyObject>::from_slices(&[CBCentralManagerScanOptionAllowDuplicatesKey], &[repetitions.as_ref()]);
                o.recepteur.scanForPeripheralsWithServices_options(None, Some(&options));
            } else {
                o.recepteur.stopScan();
            }
        }
    }

    fn emettre(&mut self, message: &Message) {
        let trame = trame(message);
        objc2::rc::autoreleasepool(|_| {
            // CBUUID lit l'octet fort d'abord, la radio émet l'octet faible d'abord.
            // SAFETY: 2 octets font un identifiant valide ; la valeur attendue est un NSArray de CBUUID.
            unsafe {
                let ids: Vec<_> = trame.as_chunks::<2>().0.iter().map(|p| CBUUID::UUIDWithData(&NSData::with_bytes(&[p[1], p[0]]))).collect();
                let liste = NSArray::from_retained_slice(&ids);
                let annonce = NSDictionary::<NSString, AnyObject>::from_slices(&[CBAdvertisementDataServiceUUIDsKey], &[liste.as_ref()]);
                let o = self.ouvrir();
                o.emetteur.stopAdvertising();
                o.emetteur.startAdvertising(Some(&annonce));
            }
        });
    }

    fn silence(&mut self) {
        // SAFETY: sans condition.
        unsafe { self.ouvrir().emetteur.stopAdvertising() }
    }
}
