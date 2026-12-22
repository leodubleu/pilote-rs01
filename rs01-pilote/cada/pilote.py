"""Cherche la voiture puis lui diffuse en continu la dernière commande."""
from __future__ import annotations

import asyncio
import time
from collections import deque

from .protocole import APPEL_V3, lire_v3, message_recherche, reconnaitre, reponse_v3
from .radio_base import ErreurRadio

NEUTRE = (0.0, 0.0)
DELAI_SECURITE = 0.5     # sans nouvelle de la page : on coupe les gaz
INTERVALLE_MIN = 0.06    # entre deux changements de trame
DUREE_APPEL = 15         # temps laissé à la voiture pour répondre
DELAI_PERTE = 4          # sans réponse aux commandes : liaison perdue


def _borner(v):
    v = float(v)
    return max(-1.0, min(1.0, v)) if v == v else 0.0


class Pilote:
    def __init__(self, radio, id_app: bytes, prevenir, dossier=None, demo=False):
        self.demo, self.dossier = demo, dossier
        self._telephone = self._reponse = 0.0
        self._entendue = None
        self.lignes, self.diffuser = deque(maxlen=200), None
        self.radio, self.id_app, self.prevenir = radio, id_app, prevenir
        self.statut, self.message, self.voiture = "deconnecte", "", None
        self._cmd, self._phares, self._vu = NEUTRE, (False, False), 0.0
        self._reveil = asyncio.Event()
        self._tache = None

    def etat(self):
        return {"type": "etat", "statut": self.statut, "message": self.message, "demo": self.demo,
                "radio": self.radio.nom, "voiture": self.voiture.nom if self.voiture else None,
                "generation": self.voiture.generation if self.voiture else None}

    def noter(self, texte):
        """Journal lisible, pour comprendre une panne après coup."""
        ligne = time.strftime("%H:%M:%S ") + texte
        self.lignes.append(ligne)
        if self.diffuser:
            self.diffuser(ligne)
        if self.dossier:
            with open(self.dossier / "journal.txt", "a", encoding="utf-8") as f:
                f.write(ligne + "\n")

    async def _changer(self, statut, message=""):
        self.statut, self.message = statut, message
        self.noter(f"état : {statut} {message}")
        await self.prevenir(self.etat())

    async def annoncer(self, statut="deconnecte", message=""):
        await self._changer(statut, message)

    def commander(self, gaz, direction, av, ar):
        self._cmd = (_borner(gaz), _borner(direction))
        self._phares = (bool(av), bool(ar))
        self._vu = asyncio.get_running_loop().time()
        self._reveil.set()

    def relacher(self):
        self._cmd = NEUTRE
        self._reveil.set()

    def connecter(self):
        if self._tache is None or self._tache.done():
            self._tache = asyncio.ensure_future(self._vie())

    async def deconnecter(self):
        if self._tache and not self._tache.done():
            self._tache.cancel()
            await asyncio.gather(self._tache, return_exceptions=True)

    async def _emettre(self, message, generation):
        trame = self.radio.habiller(message, generation)
        self.noter("envoi " + message.hex(" "))
        await self.radio.emettre(trame)

    async def _vie(self):
        erreur = None
        try:
            await self._changer("recherche")
            await self.radio.ouvrir()
            await self.radio.ecouter(self._annonce)
            await self._verifier_telephone()
            while True:
                self.voiture = await self._appeler()
                self._cmd = NEUTRE
                self.noter(f"{self.voiture.nom} a répondu")
                await self._changer("connecte")
                await self._conduire()
                # La voiture s'est tue (éteinte, trop loin) : on la rappelle.
                self.voiture = None
                await self._changer("recherche")
        except ErreurRadio as e:
            erreur = str(e)
        except Exception as e:  # une panne ne doit jamais laisser la voiture rouler
            erreur = f"Erreur inattendue : {type(e).__name__} : {e}"
        finally:
            await asyncio.shield(self._fermer(erreur))

    def _annonce(self, genre, brut):
        maintenant = asyncio.get_running_loop().time()
        if genre == "telephone":
            if lire_v3(brut):
                self._telephone = maintenant
            return
        v = reponse_v3(brut) or reconnaitre(brut, self.id_app)
        if v:
            self._reponse, self._entendue = maintenant, v

    async def _verifier_telephone(self):
        """La voiture répond aussi à l'iPhone : tant qu'il émet, on ne prouve rien."""
        self._telephone = 0.0
        await asyncio.sleep(1.5)
        if self._telephone:
            raise ErreurRadio(
                "L'appli CaDA de l'iPhone émet encore, et la voiture lui obéit à elle. Ferme-la "
                "complètement (balaie-la vers le haut), puis réessaie.")

    async def _appeler(self):
        """Appelle jusqu'à obtenir une réponse, puis rend la voiture."""
        for message, generation, duree in (
                (APPEL_V3, 3, DUREE_APPEL), (message_recherche(self.id_app), 1, 5)):
            self._entendue = None
            await self._emettre(message, generation)
            fin = asyncio.get_running_loop().time() + duree
            while asyncio.get_running_loop().time() < fin:
                if self._entendue:
                    v = self._entendue
                    if v.generation != 3:
                        await self._emettre(v.encoder(0, 0, connexion=True), v.generation)
                        await asyncio.sleep(1)
                    return v
                await asyncio.sleep(0.05)
        raise ErreurRadio(
            "La voiture ne répond pas. Éteins-la, rallume-la tout près, appli CaDA fermée et "
            "télécommande éteinte, puis réessaie.")

    async def _fermer(self, erreur):
        try:
            if self.voiture:
                await self._emettre(self.voiture.encoder(0, 0), self.voiture.generation)
                await asyncio.sleep(0.4)
            await self.radio.silence()
            await self.radio.arreter_ecoute()
        except Exception:
            pass
        self.voiture = None
        await self._changer("erreur" if erreur else "deconnecte", erreur or "")

    async def _conduire(self):
        """Suit les commandes de la page. Rend la main si la voiture ne répond plus."""
        boucle = asyncio.get_running_loop()
        envoye = None
        while self.voiture.generation != 3 or boucle.time() - self._reponse < DELAI_PERTE:
            silence = boucle.time() - self._vu > DELAI_SECURITE
            voulu = (NEUTRE if silence else self._cmd) + self._phares
            if voulu != envoye:
                await self._emettre(self.voiture.encoder(*voulu), self.voiture.generation)
                envoye = voulu
                await asyncio.sleep(INTERVALLE_MIN)
            self._reveil.clear()
            if self._cmd + self._phares != voulu and not silence:
                continue
            try:
                await asyncio.wait_for(self._reveil.wait(), 0.1)
            except asyncio.TimeoutError:
                pass
