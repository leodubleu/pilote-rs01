"""Émission et écoute BLE sur macOS (CoreBluetooth).

macOS interdit de diffuser des données « fabricant ». On passe donc, comme les
applis iPhone, par une liste d'identifiants de services 16 bits : les octets
partent dans l'air au même endroit.
"""
from __future__ import annotations

import asyncio
import os

import objc
from CoreBluetooth import (CBAdvertisementDataServiceUUIDsKey, CBCentralManager,
                           CBPeripheralManager, CBUUID)
from Foundation import NSArray, NSData, NSDictionary, NSObject
from libdispatch import dispatch_queue_create

from .protocole import trame_radio, trame_v3
from .radio_base import ErreurRadio

_ALLUME = 5
_ETATS = {
    2: "Ce Mac ne sait pas émettre en Bluetooth LE.",
    3: "macOS bloque le Bluetooth. Va dans Réglages Système > Confidentialité et "
       "sécurité > Bluetooth, autorise le Terminal, puis relance le programme.",
    4: "Le Bluetooth du Mac est éteint. Allume-le puis réessaie.",
}


class DelegueRS01(NSObject):
    """Reçoit les évènements des deux gestionnaires, sur une file dédiée."""

    def peripheralManagerDidUpdateState_(self, gestionnaire):
        self.radio._reveiller()

    def peripheralManagerDidStartAdvertising_error_(self, gestionnaire, erreur):
        self.radio._demarrage(erreur)

    def centralManagerDidUpdateState_(self, gestionnaire):
        self.radio._reveiller()

    def centralManager_didDiscoverPeripheral_advertisementData_RSSI_(self, c, p, donnees, rssi):
        brut = donnees.objectForKey_("kCBAdvDataManufacturerData")
        if brut is not None:
            self.radio._annonce("fabricant", bytes(brut))
        # Un iPhone pilote en diffusant une liste de services 16 bits.
        services = donnees.objectForKey_("kCBAdvDataServiceUUIDs") or ()
        courts = [bytes(s.data()) for s in services]
        if len(courts) >= 9 and all(len(s) == 2 for s in courts):
            self.radio._annonce("telephone", b"".join(s[::-1] for s in courts))


class RadioMac:
    nom = "macOS"

    def __init__(self):
        self._session = os.urandom(8)
        self._emetteur = self._recepteur = self._rappel = None
        self._erreur = None

    async def ouvrir(self):
        self._boucle = asyncio.get_running_loop()
        self._etat = asyncio.Event()
        if self._emetteur is None:
            self._delegue = DelegueRS01.alloc().init()
            self._delegue.radio = self
            self._file = dispatch_queue_create(b"rs01.bluetooth", None)
            self._emetteur = CBPeripheralManager.alloc().initWithDelegate_queue_(self._delegue, self._file)
            self._recepteur = CBCentralManager.alloc().initWithDelegate_queue_(self._delegue, self._file)
        # La première fois, macOS affiche une demande d'autorisation : on patiente.
        fin = self._boucle.time() + 30
        while self._boucle.time() < fin:
            etats = {int(self._emetteur.state()), int(self._recepteur.state())}
            if etats == {_ALLUME}:
                return
            for e in etats & set(_ETATS):
                raise ErreurRadio(_ETATS[e])
            self._etat.clear()
            try:
                await asyncio.wait_for(self._etat.wait(), 0.5)
            except asyncio.TimeoutError:
                pass
        raise ErreurRadio("Le Bluetooth du Mac ne répond pas. As-tu accepté la demande d'autorisation ?")

    def _reveiller(self):
        self._boucle.call_soon_threadsafe(self._etat.set)

    def _demarrage(self, erreur):
        self._erreur = str(erreur.localizedDescription()) if erreur is not None else None

    def _annonce(self, genre, brut):
        def transmettre():
            if self._rappel:
                self._rappel(genre, brut)
        self._boucle.call_soon_threadsafe(transmettre)

    def habiller(self, message: bytes, generation: int) -> bytes:
        if generation == 2:
            return b"\xc0\x00" + message + self._session
        if generation == 3:
            return trame_v3(message, 13) + bytes(range(0x13, 0x1A))
        return trame_radio(message, 13) + b"\x18\x19"

    async def emettre(self, trame: bytes):
        if self._erreur:
            erreur, self._erreur = self._erreur, None
            raise ErreurRadio("macOS refuse d'émettre : " + erreur)
        services = [
            CBUUID.UUIDWithData_(NSData.dataWithBytes_length_(bytes((trame[i + 1], trame[i])), 2))
            for i in range(0, len(trame), 2)
        ]
        self._diffuser(CBAdvertisementDataServiceUUIDsKey, NSArray.arrayWithArray_(services))

    def _diffuser(self, cle, valeur):
        # Un vrai NSDictionary : avec un dict Python, macOS reçoit une annonce vide.
        with objc.autorelease_pool():
            self._emetteur.stopAdvertising()
            self._emetteur.startAdvertising_(NSDictionary.dictionaryWithObject_forKey_(valeur, cle))

    async def silence(self):
        if self._emetteur is not None:
            self._emetteur.stopAdvertising()

    async def ecouter(self, rappel):
        self._rappel = rappel
        self._recepteur.scanForPeripheralsWithServices_options_(
            None, {"kCBScanOptionAllowDuplicates": True})

    async def arreter_ecoute(self):
        self._rappel = None
        if self._recepteur is not None:
            self._recepteur.stopScan()
