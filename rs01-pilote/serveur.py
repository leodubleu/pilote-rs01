"""Sert la page web et relaie ses commandes vers la voiture."""
from __future__ import annotations

import argparse
import asyncio
import json
import mimetypes
import os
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


async def principal(port: int, demo: bool, ouvrir: bool):
    pages = set()

    async def prevenir(etat):
        texte = json.dumps(etat)
        await asyncio.gather(*(p.send(texte) for p in pages), return_exceptions=True)

    pilote = Pilote(choisir_radio(demo), identifiant(), prevenir)

    async def page(ws):
        pages.add(ws)
        try:
            await ws.send(json.dumps(pilote.etat()))
            async for texte in ws:
                try:
                    m = json.loads(texte)
                    if m["type"] == "cmd":
                        pilote.commander(m["g"], m["d"], m["av"], m["ar"])
                    elif m["type"] == "connecter":
                        pilote.connecter()
                    elif m["type"] == "deconnecter":
                        await pilote.deconnecter()
                except (ValueError, KeyError, TypeError):
                    continue
        except ConnectionClosed:
            pass
        finally:
            pages.discard(ws)
            pilote.relacher()

    # Seule notre page peut commander : ni un autre site, ni un autre appareil.
    origines = [f"http://localhost:{port}", f"http://127.0.0.1:{port}"]
    async with serve(page, "127.0.0.1", port, process_request=fichier, origins=origines, max_size=2048):
        adresse = f"http://localhost:{port}"
        print(f"\n  Page de pilotage : {adresse}\n  Pour arrêter : Ctrl + C\n")
        if ouvrir:
            webbrowser.open(adresse)
        try:
            await asyncio.Future()
        finally:
            await pilote.deconnecter()


if __name__ == "__main__":
    a = argparse.ArgumentParser(description="Pilote la voiture CaDA RS.01 depuis le navigateur.")
    a.add_argument("--port", type=int, default=8101)
    a.add_argument("--demo", action="store_true", help="simule une voiture, sans Bluetooth")
    a.add_argument("--sans-navigateur", action="store_true")
    o = a.parse_args()
    try:
        asyncio.run(principal(o.port, o.demo, not o.sans_navigateur))
    except KeyboardInterrupt:
        print("Arrêté.")
    except OSError as e:
        raise SystemExit(f"Impossible d'ouvrir le port {o.port} ({e}). Le programme tourne-t-il déjà ?")
