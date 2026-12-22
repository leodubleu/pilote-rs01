"""Compare avec les trames de référence de BrickController2. python -m unittest"""
import asyncio
import json
import unittest
from unittest import mock

from cada import pilote as p
from cada.protocole import VoitureV1, VoitureV2, chiffrer, reconnaitre, trame_radio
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


class Conduite(unittest.IsolatedAsyncioTestCase):
    async def test_securite(self):
        """Sans nouvelle de la page, la voiture reçoit le point mort."""
        etats, ordres = [], []

        async def prevenir(e):
            etats.append(json.loads(json.dumps(e))["statut"])

        vrai = VoitureV1.encoder

        def espion(self, *a, **k):
            ordres.append(a[:2])
            return vrai(self, *a, **k)

        with mock.patch.object(VoitureV1, "encoder", espion):
            pi = p.Pilote(RadioFactice(), b"abc", prevenir)
            pi.connecter()
            await asyncio.sleep(2.3)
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


if __name__ == "__main__":
    unittest.main()
