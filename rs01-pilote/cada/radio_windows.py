"""Émission et écoute BLE sur Windows 10/11 (API WinRT)."""
from __future__ import annotations

import asyncio

from winrt.windows.devices.bluetooth.advertisement import (
    BluetoothLEAdvertisement, BluetoothLEAdvertisementPublisher,
    BluetoothLEAdvertisementPublisherStatus as Etat, BluetoothLEAdvertisementWatcher,
    BluetoothLEManufacturerData, BluetoothLEScanningMode)
from winrt.windows.storage.streams import DataWriter

from .protocole import ID_FABRICANT, trame_radio, trame_v3
from .radio_base import ErreurRadio


class RadioWindows:
    nom = "Windows"

    def __init__(self):
        self._emetteur = self._recepteur = None
        self._un_a_la_fois = False

    async def ouvrir(self):
        self._boucle = asyncio.get_running_loop()

    def habiller(self, message: bytes, generation: int) -> bytes:
        # Windows n'ajoute pas les 3 octets « flags » d'Android : on compense.
        if generation == 3:
            return bytes(3) + trame_v3(message, 15)
        return message if generation == 2 else bytes(3) + trame_radio(message, 15)

    async def _attendre(self, emetteur, *etats):
        fin = self._boucle.time() + 0.3
        while self._boucle.time() < fin:
            if emetteur.status in etats:
                break
            await asyncio.sleep(0.005)
        return emetteur.status

    async def _demarrer(self, trame):
        w = DataWriter()
        w.write_bytes(trame)
        annonce = BluetoothLEAdvertisement()
        annonce.manufacturer_data.append(BluetoothLEManufacturerData(ID_FABRICANT, w.detach_buffer()))
        e = BluetoothLEAdvertisementPublisher(annonce)
        e.start()
        return e, await self._attendre(e, Etat.STARTED, Etat.ABORTED)

    async def emettre(self, trame: bytes):
        """La nouvelle trame part avant de couper l'ancienne, si l'adaptateur le permet."""
        try:
            if self._un_a_la_fois:
                await self.silence()
            nouveau, etat = await self._demarrer(trame)
            if etat != Etat.STARTED and self._emetteur is not None:
                nouveau.stop()
                self._un_a_la_fois = True
                await self.silence()
                nouveau, etat = await self._demarrer(trame)
        except OSError as e:
            raise ErreurRadio(f"Windows refuse d'émettre en Bluetooth ({e}). Le Bluetooth est-il allumé ?") from e
        ancien, self._emetteur = self._emetteur, nouveau
        if ancien is not None:
            ancien.stop()
        if etat == Etat.ABORTED:
            self._emetteur = None
            raise ErreurRadio("Windows n'arrive pas à émettre. Vérifie que le Bluetooth est allumé ; "
                              "sinon, cet adaptateur ne sait pas diffuser en Bluetooth LE.")

    async def silence(self):
        if self._emetteur is not None:
            e, self._emetteur = self._emetteur, None
            e.stop()
            await self._attendre(e, Etat.STOPPED, Etat.ABORTED)

    async def ecouter(self, rappel):
        def recu(_, evenement):
            for md in evenement.advertisement.manufacturer_data:
                brut = md.company_id.to_bytes(2, "little") + bytes(md.data)
                self._boucle.call_soon_threadsafe(rappel, "fabricant", brut)
            courts = [u.bytes_le[:2] for u in evenement.advertisement.service_uuids]
            if len(courts) >= 9:
                self._boucle.call_soon_threadsafe(rappel, "telephone", b"".join(courts))
        r = BluetoothLEAdvertisementWatcher()
        r.scanning_mode = BluetoothLEScanningMode.ACTIVE
        self._jeton = r.add_received(recu)
        try:
            r.start()
        except OSError as e:
            raise ErreurRadio(f"Windows n'arrive pas à écouter en Bluetooth ({e}). Est-il allumé ?") from e
        self._recepteur = r

    async def arreter_ecoute(self):
        if self._recepteur is not None:
            r, self._recepteur = self._recepteur, None
            r.remove_received(self._jeton)
            r.stop()
