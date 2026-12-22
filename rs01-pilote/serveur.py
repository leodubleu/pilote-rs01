"""Sert la page web et relaie ses commandes vers la voiture."""
from __future__ import annotations

import argparse
import asyncio
import json
import mimetypes
import os
import sys
import threading
import webbrowser
from pathlib import Path

from websockets.asyncio.server import serve
from websockets.datastructures import Headers
from websockets.exceptions import ConnectionClosed
from websockets.http11 import Response

from cada.pilote import Pilote
from cada.radio_base import choisir_radio

RACINE = Path(__file__).resolve().parent
WEB = RACINE / "web"
MESURES = RACINE / "mesures.json"
TYPES = {".js": "text/javascript", ".woff2": "font/woff2", ".html": "text/html; charset=utf-8"}


def identifiant() -> bytes:
    """3 octets gardés d'une fois sur l'autre : la voiture reconnaît ce PC."""
    f = RACINE / "identifiant.txt"
    try:
        v = bytes.fromhex(f.read_text().strip())
        if len(v) == 3:
            return v
    except (OSError, ValueError):
        pass
    v = bytes(1 + b % 255 for b in os.urandom(3))
    f.write_text(v.hex())
    return v


def lire_mesures(f=None) -> dict:
    """{"4": [27.5, 58.5], ...} : distances en cm après 1 s et 2 s, par cran."""
    try:
        crans = json.loads((f or MESURES).read_text(encoding="utf-8"))["crans"]
        return {n: [c.get("1s", ""), c.get("2s", "")] for n, c in crans.items()}
    except (OSError, ValueError, KeyError, AttributeError, TypeError):
        return {}


def ecrire_mesures(mesures: dict, f=None):
    lignes = []
    for n in "1234567":
        paire = mesures.get(n) or ["", ""]
        a, b = (v if type(v) in (int, float) and 0 <= v <= 2000 else None for v in paire[:2])
        c = {k: v for k, v in (("1s", a), ("2s", b)) if v is not None}
        if a is not None and b is not None and b >= a:
            c["km_h"] = round((b - a) * 0.036, 2)
        if c:
            lignes.append(f'  "{n}": {json.dumps(c)}')
    f = f or MESURES
    provisoire = f.with_suffix(".tmp")
    provisoire.write_text(
        '{\n "description": "Distances en cm après 1 s et 2 s de roulage, par cran de vitesse (1 à 7)",\n'
        ' "crans": {\n' + ",\n".join(lignes) + "\n }\n}\n", encoding="utf-8")
    provisoire.replace(f)


def fichier(_connexion, requete):
    chemin = requete.path.split("?")[0]
    if chemin == "/ws":
        return None
    cible = (WEB / (chemin.lstrip("/") or "index.html")).resolve()
    if WEB not in cible.parents or not cible.is_file():
        return Response(404, "Not Found", Headers({"Content-Length": "0"}), b"")
    corps = cible.read_bytes()
    genre = TYPES.get(cible.suffix) or mimetypes.guess_type(cible.name)[0] or "application/octet-stream"
    return Response(200, "OK", Headers({
        "Content-Type": genre, "Content-Length": str(len(corps)),
        "Cache-Control": "no-cache", "Connection": "close"}), corps)


async def principal(port: int, demo: bool, ouvrir: bool, pret=None):
    pages = set()

    async def prevenir(etat):
        texte = json.dumps(etat)
        await asyncio.gather(*(p.send(texte) for p in pages), return_exceptions=True)

    pilote = Pilote(choisir_radio(demo), identifiant(), prevenir, RACINE, demo)

    def diffuser(ligne):
        texte = json.dumps({"type": "journal", "lignes": [ligne]})
        for p in list(pages):
            asyncio.ensure_future(envoyer(p, texte))

    async def envoyer(p, texte):
        try:
            await p.send(texte)
        except ConnectionClosed:
            pass

    pilote.diffuser = diffuser
    (RACINE / "journal.txt").unlink(missing_ok=True)      # un journal par lancement
    pilote.noter(f"--- démarrage, radio {pilote.radio.nom}")
    maitre = None     # avec plusieurs pages ouvertes, seule la dernière utilisée pilote

    async def page(ws):
        nonlocal maitre
        pages.add(ws)
        try:
            await ws.send(json.dumps(pilote.etat()))
            await ws.send(json.dumps({"type": "journal", "debut": True, "lignes": list(pilote.lignes)}))
            await ws.send(json.dumps({"type": "mesures", "mesures": lire_mesures()}))
            async for texte in ws:
                try:
                    m = json.loads(texte)
                    if m["type"] == "cmd":
                        if maitre is None or m.get("actif"):
                            maitre = ws
                        if maitre is ws:
                            pilote.commander(m["g"], m["d"], m["av"], m["ar"])
                    elif m["type"] == "mesures":
                        ecrire_mesures(m["mesures"])
                    elif m["type"] == "reel":
                        if pilote.demo:
                            try:
                                pilote.radio, pilote.demo = choisir_radio(False), False
                                await pilote.annoncer()
                            except Exception as e:
                                await pilote.annoncer("erreur", f"Bluetooth indisponible : {e}")
                    elif pilote.demo:
                        continue
                    elif m["type"] == "connecter":
                        pilote.connecter()
                    elif m["type"] == "deconnecter":
                        await pilote.deconnecter()
                except (ValueError, KeyError, TypeError, AttributeError):
                    continue
        except ConnectionClosed:
            pass
        finally:
            pages.discard(ws)
            if maitre is ws:
                maitre = None
                pilote.relacher()

    # Seule notre page peut commander : ni un autre site, ni un autre appareil.
    origines = [f"http://localhost:{port}", f"http://127.0.0.1:{port}"]
    async with serve(page, "127.0.0.1", port, process_request=fichier, origins=origines, max_size=2048):
        adresse = f"http://localhost:{port}"
        print(f"\n  Page de pilotage : {adresse}\n  Pour arrêter : Ctrl + C\n")
        if ouvrir:
            webbrowser.open(adresse)
        if pret:
            pret()
        try:
            await asyncio.Future()
        finally:
            await pilote.deconnecter()


def dans_une_fenetre(port: int, demo: bool):
    """Sur Mac : la page dans une vraie fenêtre d'appli, le serveur à côté."""
    import webview

    boucle = asyncio.new_event_loop()
    tache = boucle.create_task(principal(port, demo, False, pret=lambda: pret.set()))
    pret, erreurs = threading.Event(), []

    def tourner():
        asyncio.set_event_loop(boucle)
        try:
            boucle.run_until_complete(tache)
        except asyncio.CancelledError:
            pass
        except BaseException as e:
            erreurs.append(e)
        finally:
            pret.set()

    fil = threading.Thread(target=tourner, daemon=True)
    fil.start()
    pret.wait()
    if not erreurs:
        webview.create_window("Pilote RS.01", f"http://localhost:{port}", width=1280, height=820)
        webview.start(private_mode=False, storage_path=str(RACINE / ".fenetre"))
        # Fenêtre fermée : on met la voiture au point mort avant de quitter.
        boucle.call_soon_threadsafe(tache.cancel)
        fil.join(3)
    if erreurs:
        raise erreurs[0]


if __name__ == "__main__":
    a = argparse.ArgumentParser(description="Pilote la voiture CaDA RS.01 depuis le navigateur.")
    a.add_argument("--port", type=int, default=8101)
    a.add_argument("--demo", action="store_true", help="ouvre la page sans utiliser le Bluetooth")
    a.add_argument("--sans-navigateur", action="store_true")
    a.add_argument("--navigateur", action="store_true", help="sur Mac, page dans le navigateur au lieu d'une fenêtre")
    o = a.parse_args()
    try:
        if sys.platform == "darwin" and not (o.navigateur or o.sans_navigateur):
            dans_une_fenetre(o.port, o.demo)
        else:
            asyncio.run(principal(o.port, o.demo, not o.sans_navigateur))
    except KeyboardInterrupt:
        print("Arrêté.")
    except OSError as e:
        raise SystemExit(f"Impossible d'ouvrir le port {o.port} ({e}). Le programme tourne-t-il déjà ?")
