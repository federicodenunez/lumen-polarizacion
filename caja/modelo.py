"""Motor opcional. Reproduce la receta de umbrales de clasificacion/clasificar.py."""
import os
from pathlib import Path
from importlib.metadata import version, PackageNotFoundError

os.environ.update(TABPFN_DISABLE_TELEMETRY="1", HF_HUB_DISABLE_TELEMETRY="1",
                  HF_HUB_OFFLINE="1", OMP_NUM_THREADS="4", OPENBLAS_NUM_THREADS="1",
                  MKL_NUM_THREADS="4")
os.environ.setdefault("MPLCONFIGDIR", str(Path(__file__).parent / ".cache" / "mpl"))


def matrix(values, train_count):
    import numpy as np
    rng = np.random.default_rng(0)
    nf = values.shape[1]
    order = np.concatenate([rng.permutation(nf) for _ in range(-(-40 // nf))])[:40]
    cuts = []
    for f in order:
        ref, q = rng.choice(train_count), rng.uniform()
        u = int(np.abs(values[ref, f, :, 0] - q).argmin())
        cuts.append((f, u))
    return np.column_stack([values[:, f, u, k] for k in range(4) for f, u in cuts])


def predict(payload):
    try:
        if version('tabpfn') != '10.3.0':
            raise PackageNotFoundError
        import numpy as np
        from tabpfn import TabPFNClassifier
        from tabpfn.constants import ModelVersion
        from tabpfn.model_loading import get_cache_dir
        from preparar_modelo import PESOS
    except ImportError as exc:
        raise RuntimeError('Falta el entorno de TabPFN 3.5. Seguí los pasos de instalación del LEEME o usá similitud local.') from exc
    path = Path(get_cache_dir()) / PESOS
    if not path.is_file():
        raise RuntimeError('Faltan los pesos locales. Ejecutá preparar_modelo.py antes de usar TabPFN.')
    y = np.asarray(payload['classes'], dtype=int)
    data = np.asarray(payload['data'], dtype=float)
    if (y.ndim != 1 or data.ndim != 3 or data.shape[0] != len(y)+1 or data.shape[2] != 1028
            or not 1 <= data.shape[1] <= 40 or not np.isfinite(data).all()
            or len(set(y)) < 2 or set(y) != set(range(len(set(y))))):
        raise ValueError('Datos de entrenamiento inválidos.')
    x = matrix(data.reshape(len(y)+1, -1, 257, 4), len(y))
    try:
        model = TabPFNClassifier.create_default_for_version(ModelVersion('v3.5'),
                    model_path=path, device='cpu', n_estimators=8, random_state=0,
                    ignore_pretraining_limits=True)
        model.fit(x[:-1], y)
        scores = model.predict_proba(x[-1:])[0]
        if not np.isfinite(scores).all() or len(scores) != len(set(y)):
            raise ValueError()
        return {'scores': scores.tolist()}
    except Exception as exc:
        raise RuntimeError('TabPFN no pudo evaluar esta serie. Revisá el entorno o probá con similitud local.') from exc

