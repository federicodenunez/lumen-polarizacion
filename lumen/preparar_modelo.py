"""Descarga únicamente los pesos oficiales del clasificador local. No accede a las fotos."""
import os
import sys
from pathlib import Path
os.environ["TABPFN_DISABLE_TELEMETRY"] = "1"
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
os.environ.setdefault("HF_HUB_DISABLE_PROGRESS_BARS", "1")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("MPLCONFIGDIR", str(Path(__file__).resolve().parent.parent.parent / "work" / "mpl"))
from tabpfn.constants import ModelVersion
from tabpfn.model_loading import get_cache_dir, download_model
from safetensors import safe_open

PESOS = "tabpfn-v3.5-20260909.safetensors"

def preparar():
    ruta = Path(get_cache_dir()) / PESOS
    if not ruta.is_file():
        print("TabPFN v3.5 necesita los pesos. Si se abre Prior Labs, iniciá sesión y revisá la licencia en tu navegador.", flush=True)
        resultado = download_model(ruta, version=ModelVersion("v3.5"), which="classifier", model_name=PESOS)
        if resultado != "ok":
            errores = ", ".join(type(e).__name__ for e in resultado)
            raise SystemExit(f"No se completó la descarga ({errores}). Revisá tu conexión y el acceso en https://ux.priorlabs.ai/account/licenses y volvé a intentar.")
    with safe_open(ruta,framework="pt",device="cpu") as f:
        if not f.keys():
            raise SystemExit("El archivo de pesos está vacío.")
    print(f"Pesos verificados en {ruta} ({ruta.stat().st_size:,} bytes).")
    return ruta

if __name__ == "__main__":
    preparar()
