"""Compare avec les trames de référence de BrickController2. python -m unittest"""
import asyncio
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import serveur
from cada import pilote as p
from cada.protocole import APPEL_V3, VoitureV1, VoitureV2, VoitureV3, chiffrer, lire_v3, reponse_v3, trame_v3, reconnaitre, trame_radio
from cada.radio_base import RadioFactice

h = bytes.fromhex


class Protocole(unittest.TestCase):
    def test_trame_radio(self):
        d = h("75130000000000000000808000000000")
        self.assertEqual(trame_radio(d, 13), h("C03DCA666D32B29ED257A13DA766B075B191489677F8BD4D"))
        self.assertEqual(trame_radio(d, 15), h("EE1BC8AF9F3CCD42FA2AB4E7D40CB62EA682C9F20E7F8223"))

    def test_chiffrement(self):
        d = bytearray(h("aabb123456789abcde"))
        chiffrer(d)
        self.assertEqual(d, h("8afb50fadd7344cbde"))

    def test_v1(self):
        with mock.patch("os.urandom", return_value=h("3240")):
            t = VoitureV1(h("010203"), h("040506")).encoder(0, 0, True, True)
        self.assertEqual(t, h("7513010203040506D6A42589266D2525"))

    def test_v2(self):
        v = VoitureV2(h("20b9"), h("7640"))
        self.assertEqual(v.encoder(0, 0, connexion=True), h("aa111120b97640323200b2a1ccb892a0"))
        self.assertEqual(v.encoder(0, 0), h("bb111120b97640535300d3a1ccb892b0"))
        v = VoitureV2(h("c9c1"), h("b7a4"), 0xF9)
        self.assertEqual(v.encoder(0.75, 0), h("bb1111c9c1b7a402a20022faccb892b0"))
        v = VoitureV2(h("20b9"), h("7640"), 0x0A)
        self.assertEqual(v.encoder(0, -1, True, True), h("bb111120b9764040c003c00bccb892b0"))

    def test_reconnaissance(self):
        v = reconnaitre(h("f0ff75490105946162630000818200000000"), b"abc")
        self.assertEqual((v.generation, v.adresse), (1, h("010594")))
        self.assertIsNone(reconnaitre(h("f0ff75490105946362610000818200000000"), b"abc"))
        v = reconnaitre(h("aa1111000020b985000000a1ccb892a0"), b"abc")
        self.assertEqual((v.generation, v.adresse), (2, h("20b9")))
        self.assertIsNone(reconnaitre(h("aa1111123420b986000000a1ccb892a0"), b"abc"))


    def test_v3_messages_reels(self):
        """Messages captés entre un iPhone et la voiture."""
        for fin, octet in (("03df7a0d", 0x80), ("43df1c4b", 0xC0), ("c3dfd0c7", 0x40), ("83dfb681", 0)):
            o = h("f90849e2c75a447c139ab989d90132" + fin)
            d = lire_v3(o + bytes(range(0x13, 0x1A)))
            self.assertEqual(d, h("7d0e0783343807") + bytes((octet, 0x72)))
            self.assertEqual(trame_v3(d, 13), o)

    def test_v3_commandes(self):
        """Relevé des gestes faits sur l'appli."""
        v = reponse_v3(h("f0ff720e07833438070e7d"))
        self.assertEqual(v.adresse, h("343807"))
        for (g, d), octet in {(0, 0): 0x08, (4/7, 0): 0xC8, (6/7, 0): 0xE8, (-4/7, 0): 0x48,
                              (0, -1): 0x0F, (0, 1): 0x07, (4/7, -1): 0xCF}.items():
            self.assertEqual(v.encoder(g, d), h("7d0e0783343807") + bytes((octet, 0x72)))
        self.assertIsNone(reponse_v3(h("f0ff720e07830000000e7d")))
        self.assertEqual(reponse_v3(h("f0ff5c0e07833438070ea5")).adresse, h("343807"))
        self.assertEqual(trame_v3(APPEL_V3, 13), h("f90849e2c75a447ccb9ab989ed393583f1ce37"))


class Mesures(unittest.TestCase):
    def test_aller_retour(self):
        f = Path(tempfile.mkdtemp()) / "m.json"
        self.assertEqual(serveur.lire_mesures(f), {})
        serveur.ecrire_mesures({"4": [27.5, 58.5], "5": [50, ""], "6": ["x", True], "9": [1, 2]}, f)
        self.assertEqual(serveur.lire_mesures(f), {"4": [27.5, 58.5], "5": [50, ""]})
        self.assertEqual(json.loads(f.read_text())["crans"]["4"]["km_h"], 1.12)


class Conduite(unittest.IsolatedAsyncioTestCase):
    async def test_securite(self):
        """Sans nouvelle de la page, la voiture reçoit le point mort."""
        etats, ordres = [], []

        async def prevenir(e):
            etats.append(json.loads(json.dumps(e))["statut"])

        vrai = VoitureV3.encoder

        def espion(self, *a, **k):
            ordres.append(a[:2])
            return vrai(self, *a, **k)

        with mock.patch.object(VoitureV3, "encoder", espion):
            pi = p.Pilote(RadioFactice(), b"abc", prevenir)
            pi.connecter()
            await asyncio.sleep(2)
            self.assertEqual(pi.statut, "connecte")
            pi.commander(1, -1, False, False)
            await asyncio.sleep(0.2)
            self.assertEqual(ordres[-1], (1, -1))
            await asyncio.sleep(0.7)
            self.assertEqual(ordres[-1], (0, 0))
            pi.commander(0.5, float("nan"), False, False)
            await asyncio.sleep(0.2)
            self.assertEqual(ordres[-1], (0.5, 0))
            await pi.deconnecter()
        self.assertEqual(ordres[-1], (0, 0))
        self.assertEqual(etats, ["recherche", "connecte", "deconnecte"])

    async def test_liaison_perdue_puis_retrouvee(self):
        etats = []

        async def prevenir(e):
            etats.append(e["statut"])

        with mock.patch.object(p, "DELAI_PERTE", 0.6):
            pi = p.Pilote(RadioFactice(), b"abc", prevenir)
            pi.connecter()
            for i in range(24):         # commandes changeantes : la voiture répond à chacune
                pi.commander(i % 2 / 2, 0, False, False)
                if i == 20:
                    self.assertEqual(etats, ["recherche", "connecte"])
                    pi.radio.repond = False
                await asyncio.sleep(0.1)
            await asyncio.sleep(0.6)
            self.assertEqual(etats[2], "recherche")
            pi.radio.repond = True
            await pi.radio.emettre(p.APPEL_V3)
            await asyncio.sleep(0.2)
            self.assertEqual(etats[3], "connecte")
            await pi.deconnecter()


if __name__ == "__main__":
    unittest.main()
