"""Prépare l'environnement au premier lancement, puis démarre le serveur."""
import signal
import subprocess
import sys
from pathlib import Path

if sys.version_info < (3, 9):
    raise SystemExit("Il faut Python 3.9 ou plus récent : https://www.python.org/downloads/")

ici = Path(__file__).resolve().parent
venv = ici / ".venv"
python = venv / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
pret = venv / "pret.txt"
besoins = (ici / "requirements.txt").read_text()

if not pret.exists() or pret.read_text() != besoins:
    print("Premier lancement : installation des bibliothèques (une minute environ)...")
    subprocess.check_call([sys.executable, "-m", "venv", str(venv)])
    subprocess.check_call([str(python), "-m", "pip", "install", "-q", "-r", str(ici / "requirements.txt")])
    pret.write_text(besoins)

# Ctrl + C est géré par le serveur : il met la voiture au point mort avant de quitter.
signal.signal(signal.SIGINT, lambda *_: None)
sys.exit(subprocess.call([str(python), str(ici / "serveur.py")] + sys.argv[1:]))
