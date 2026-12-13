"""Clasifica H y V con PPV, MPV, MIPV en X e Y y TabPFN v3.5.

  python clasificacion/clasificar.py --verificar
  python clasificacion/clasificar.py --rapido
  python clasificacion/clasificar.py --loo
      Ocho particiones. Cada LED queda fuera una vez, con sus muestras H y V juntas.
  python clasificacion/clasificar.py --loo --variables ppv
      Repite la prueba anterior con las mismas 40 selecciones de filtro y umbral.
  python clasificacion/clasificar.py Dataset --evaluar Dataset_2
      Entrena con la primera vuelta y evalúa en la segunda, en posiciones distintas.

Por defecto se usan 5 posiciones para entrenar y 3 para evaluar. Con --loo se usan 7 y 1.
Cada umbral se elige con una foto de entrenamiento. Sobre la misma máscara de píxeles
se miden la fracción seleccionada, la intensidad media y las coordenadas medias.
"""
import argparse, itertools, os, time
INICIO = time.perf_counter()
import json
from datetime import datetime
from pathlib import Path
os.environ["TABPFN_DISABLE_TELEMETRY"] = "1"
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
os.environ.setdefault("MPLCONFIGDIR", str(Path(__file__).resolve().parent.parent.parent / "work" / "mpl"))
import cv2
import numpy as np
import pandas as pd

AQUI = Path(__file__).resolve().parent
DATOS = AQUI.parent / "Dataset"
TIPOS = ("ppv", "mpv", "mipv_x", "mipv_y")
GRUPOS = {"ppv": TIPOS[:1], "ppv-mpv": TIPOS[:2], "ppv-mipv": (TIPOS[0], *TIPOS[2:]), "todas": TIPOS}


def coordenadas(forma):
    """Índices de columna X y fila Y, desde cero en la esquina superior izquierda."""
    alto, ancho = forma
    return np.tile(np.arange(ancho, dtype=float), alto), np.repeat(np.arange(alto, dtype=float), ancho)


def estadisticas(im, xy):
    """Una fila por corte u. La máscara I > u - 0.5 equivale a I >= u en uint8."""
    def acumular(hist):
        return np.append(hist[::-1].cumsum()[::-1], 0)

    pixeles = im.ravel()
    hist = np.bincount(pixeles, minlength=256)
    cantidad = acumular(hist)
    # Sin píxeles seleccionados, PPV y MPV valen 0 y las coordenadas quedan fuera de la imagen.
    salida = np.empty((257, len(TIPOS)))
    salida[:, 0] = cantidad / im.size
    salida[:, 1] = acumular(hist * np.arange(256)) / np.maximum(cantidad, 1)
    for eje, valores in enumerate(xy, start=2):
        suma = acumular(np.bincount(pixeles, weights=valores, minlength=256))
        salida[:, eje] = -1
        np.divide(suma, cantidad, out=salida[:, eje], where=cantidad > 0)
    return salida


def cargar(raiz):
    """Precálculo por foto sin mezclar muestras. Ejes de la tabla numérica: muestra, filtro, corte, tipo."""
    manifiesto = raiz / "dataset.csv"
    if not manifiesto.is_file():
        raise SystemExit(f"Falta {manifiesto}. Elegí la carpeta que contiene dataset.csv y fotos.")
    t = pd.read_csv(manifiesto, dtype={"polaridad": str}, keep_default_na=False)
    if not {"muestra","posicion","polaridad"}.issubset(t.columns):
        raise SystemExit("Faltan columnas de identificación en dataset.csv.")
    pares = set(zip(t.posicion, t.polaridad))
    if len(t) != 16 or pares != set(itertools.product(range(1,9), "HV")) or not t.muestra.is_unique:
        raise SystemExit("Se necesitan las 16 muestras únicas de los LED 1 a 8 en H y V.")
    todos = [c for c in t if c.startswith("filtro_")]
    filtros = [c for c in todos if (t[c] != "").all()]
    if not filtros:
        raise SystemExit("Ningun filtro tiene las fotos de todas las muestras.")
    if len(filtros) < len(todos):
        print(f"Se usan {len(filtros)} de {len(todos)} filtros. Los demás quedan pendientes hasta completar las dos orientaciones.")
    valores = np.empty((len(t), len(filtros), 257, len(TIPOS)))
    for i, j in np.ndindex(len(t), len(filtros)):
        fila = t.iloc[i]
        numero = int(filtros[j].split("_")[1])
        esperado = f"fotos/filtro{numero:02d}_pol{fila.polaridad}_pos{int(fila.posicion)}.png"
        relativo = str(fila[filtros[j]]).replace(chr(92), "/")
        if relativo != esperado:
            raise SystemExit(f"El nombre no coincide con el filtro, la orientación y el LED. Revisá {relativo}. Se esperaba {esperado}.")
        archivo = raiz / relativo
        if not archivo.is_file():
            raise SystemExit(f"Falta {archivo}.")
        im = cv2.imdecode(np.fromfile(archivo,dtype=np.uint8), cv2.IMREAD_UNCHANGED)
        if im is None:
            raise SystemExit(f"No se puede leer {archivo}.")
        if im.dtype != np.uint8 or im.ndim != 2:
            raise SystemExit(f"Se esperaba una foto de un canal y 8 bits en {archivo}.")
        if i == j == 0:
            forma = im.shape
            xy = coordenadas(forma)
        if im.shape != forma:
            raise SystemExit(f"La resolución de {archivo} cambió durante la serie.")
        valores[i, j] = estadisticas(im, xy)
    return t, filtros, valores


def features(valores, train, n, rng, tipos=TIPOS):
    """Una sola selección de n umbrales de entrenamiento, compartida por todas las mediciones."""
    nf = valores.shape[1]
    orden = np.concatenate([rng.permutation(nf) for _ in range(-(-n // nf))])[:n]
    cortes = []
    for f in orden:
        ref, q = rng.choice(train), rng.uniform()
        u = int(np.abs(valores[ref, f, :, 0] - q).argmin())
        cortes.append((f, ref, q, u))
    receta = []
    columnas = []
    for tipo in tipos:
        for k, (f, ref, q, u) in enumerate(cortes, 1):
            nombre = f"{tipo}_{k:02d}"
            columnas.append(valores[:, f, u, TIPOS.index(tipo)])
            receta.append(dict(feature=nombre, tipo=tipo, seleccion=k, filtro=f, ref=ref,
                               cuantil=q, umbral=(u - .5) / 127.5 - 1, umbral_8bits=u - .5))
    return np.column_stack(columnas), receta


def describir(receta, filtros, t):
    for item in receta:
        r = item.copy()
        ref = r.pop("ref")
        yield {**r, "filtro": filtros[r["filtro"]], "muestra_ref": t.muestra[ref], "led_ref": t.posicion[ref]}


def tabpfn(device, n_estimators):
    from preparar_modelo import preparar
    preparar()
    from tabpfn import TabPFNClassifier
    from tabpfn.constants import ModelVersion

    def predecir(X, y, Q):
        inicio = time.perf_counter()
        m = TabPFNClassifier.create_default_for_version(ModelVersion("v3.5"), device=device, n_estimators=n_estimators,
                                                        random_state=0, ignore_pretraining_limits=True)
        m.fit(X, y)
        fit = time.perf_counter()
        probabilidades = m.predict_proba(Q)[:, list(m.classes_).index(1)]
        fin = time.perf_counter()
        if not np.isfinite(probabilidades).all():
            raise SystemExit("El modelo produjo probabilidades no finitas.")
        predecir.medidas.append((fit-inicio, fin-fit))
        return probabilidades
    predecir.medidas = []
    return predecir


def evaluar_por_led(a, t, filtros, datos, posiciones, pos, y):
    """Cada LED se evalúa una sola vez con sus dos orientaciones fuera del ajuste."""
    sufijo = "dos_vueltas" if a.evaluar else "una_vuelta"
    nombre = f"{len(filtros):02d}_filtros_loo_{sufijo}_{a.variables}"
    sal = AQUI / "resultados" / nombre / datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    sal.mkdir(parents=True, exist_ok=False)
    ids = ["vuelta", "muestra", "posicion", "polaridad"]
    t[ids + filtros].to_csv(sal / "fotos_utilizadas.csv", index=False)
    print(f"Resultados en {sal}", flush=True)
    rng = np.random.default_rng(a.semilla)
    # Una única permutación de las etiquetas de cada par, común a las ocho particiones.
    control_rng = np.random.default_rng(np.random.SeedSequence([a.semilla, 1]))
    cambio = dict(zip(posiciones, control_rng.integers(0, 2, len(posiciones))))
    mezcladas = y ^ np.array([cambio[v] for v in pos])
    modelo = tabpfn(a.device, a.estimadores)
    predicciones, particiones, umbrales, tablas = [], [], [], []
    for led in posiciones:
        tr, te, X, receta = datos([led], rng)
        idx = np.flatnonzero(te)
        if (tr.sum() != 14 or len(idx) != 2 or set(y[idx]) != {0,1}
                or any(pos[tr] == led) or any(not tr[r["ref"]] for r in receta)
                or not np.isfinite(X).all()):
            raise SystemExit(f"Revisá la separación por LED en la partición {led}.")
        umbrales.extend({"led_test": led, **r} for r in describir(receta, filtros, t))
        detalle = t[ids].assign(led_test=led, parte=np.select([tr, te], ["train","test"], "sin usar"))
        tablas.append(pd.concat([detalle, pd.DataFrame(X, columns=[r["feature"] for r in receta])], axis=1))
        # El control usa la misma matriz X que la prueba real.
        p = modelo(X[tr], y[tr], X[te])
        pc = modelo(X[tr], mezcladas[tr], X[te])
        aciertos = int(np.sum((p >= .5) == y[te]))
        control = int(np.sum((pc >= .5) == mezcladas[te]))
        particiones.append(dict(led_test=int(led), aciertos=aciertos, aciertos_control=control, total=2))
        for i, prob, prob_c in zip(idx, p, pc):
            predicciones.append(dict(led_test=int(led), muestra=int(t.muestra[i]),
                polaridad=t.polaridad[i], prediccion="V" if prob >= .5 else "H", prob_V=float(prob),
                etiqueta_control="HV"[mezcladas[i]], prediccion_control="V" if prob_c >= .5 else "H",
                prob_V_control=float(prob_c)))
        print(f"LED {led} · {aciertos}/2 aciertos · control {control}/2", flush=True)
    pred = pd.DataFrame(predicciones).sort_values(["led_test","polaridad"])
    if len(pred) != 16 or pred.muestra.nunique() != 16:
        raise SystemExit("La validación debe predecir cada muestra exactamente una vez.")
    pred.to_csv(sal / "predicciones.csv", index=False)
    pd.DataFrame(particiones).to_csv(sal / "particiones.csv", index=False)
    pd.DataFrame(umbrales).to_csv(sal / "features.csv", index=False)
    pd.concat(tablas, ignore_index=True).to_csv(sal / "tabla.csv", index=False)
    total = int((pred.polaridad == pred.prediccion).sum())
    control = int((pred.etiqueta_control == pred.prediccion_control).sum())
    segundos = time.perf_counter()-INICIO
    resumen = dict(modelo="TabPFN v3.5", filtros=filtros, semilla=a.semilla, estimadores=a.estimadores,
                   variables=X.shape[1], tipos=GRUPOS[a.variables], umbrales=a.features,
                   particiones=8, muestras=16, aciertos=total, aciertos_control=control,
                   segundos=segundos, ejecuciones=len(modelo.medidas), dos_vueltas=bool(a.evaluar))
    (sal / "resumen.json").write_text(json.dumps(resumen, indent=2), encoding="utf-8")
    def porcentaje(x):
        return f"{100*x:.2f}".rstrip("0").rstrip(".").replace(".",",")+" %"
    lineas = ["# Polarización · Un LED fuera por vez", "",
              f"**{total}/16 aciertos ({porcentaje(total/16)})** · Control con etiquetas mezcladas {control}/16 ({porcentaje(control/16)}).", "",
              f"TabPFN v3.5 · {len(filtros)} filtros · {X.shape[1]} variables ({a.descripcion}) · {a.estimadores} estimadores · Semilla {a.semilla}.", "",
              "En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.", "",
              "| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |",
              "|---|---|---|---|---|---|---|"]
    for fila in particiones:
        led = fila["led_test"]
        h,v = list(pred[pred.led_test == led].itertuples())
        lineas.append(f"| {led} | {h.prediccion} | {porcentaje(h.prob_V)} | {v.prediccion} | {porcentaje(v.prob_V)} | {fila['aciertos']}/2 | {fila['aciertos_control']}/2 |")
    lineas += ["","El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.", "",
               "Se entrenó con la primera vuelta y se evaluó la segunda." if a.evaluar else "Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.", "",
               f"Tiempo total de {segundos:.1f} s en {a.device}."]
    (sal / "reporte.md").write_text("\n".join(lineas)+"\n", encoding="utf-8")
    print("\n".join(lineas), flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dataset", nargs="?", type=Path, default=DATOS, help="Carpeta con dataset.csv. Por defecto usa Dataset junto a clasificacion.")
    ap.add_argument("--verificar", action="store_true", help="Verifica las fotos y exporta las variables sin usar los pesos.")
    ap.add_argument("--evaluar", type=Path, help="segunda vuelta: el test sale de este dataset")
    ap.add_argument("--features", "--umbrales", type=int, default=40, help="Cantidad de selecciones de filtro y umbral por partición.")
    ap.add_argument("--variables", choices=GRUPOS, default="todas", help="Por defecto usa PPV, MPV y las dos coordenadas de MIPV.")
    ap.add_argument("--test", type=int, nargs=3, help="posiciones de test, ej. --test 2 5 7 (si no, 3 al azar)")
    ap.add_argument("--semilla", type=int, default=0)
    ap.add_argument("--device", default="cpu")
    ap.add_argument("--estimadores", type=int, default=8)
    ap.add_argument("--rapido", action="store_true", help="solo la particion principal")
    ap.add_argument("--loo", "--dejar-un-led", action="store_true", help="Deja fuera una posición por vez en 8 particiones.")
    a = ap.parse_args()
    if a.loo and (a.test or a.rapido or a.verificar):
        ap.error("El modo --loo ejecuta las ocho particiones. Usalo por separado de --test, --rapido o --verificar.")
    if a.features < 1 or a.estimadores < 1:
        ap.error("Las cantidades de variables y estimadores tienen que ser positivas.")
    if a.evaluar and a.dataset.resolve() == a.evaluar.resolve():
        ap.error("Elegí dos vueltas diferentes para evaluar.")
    t0 = time.time()
    tipos = GRUPOS[a.variables]
    a.descripcion = ", ".join(t.upper() for t in tipos)
    t, filtros, valores = cargar(a.dataset)
    t["vuelta"] = 1
    if a.evaluar:
        t2, filtros2, valores2 = cargar(a.evaluar)
        if set(t2.polaridad) != set(t.polaridad):
            raise SystemExit("Las dos vueltas no tienen las mismas polaridades.")
        usadas = [d / "config_usada.json" for d in (a.dataset, a.evaluar)]
        if all(u.exists() for u in usadas) and usadas[0].read_text() != usadas[1].read_text():
            print("Atención. Las vueltas se sacaron con configuraciones distintas.")
        comunes = [f for f in filtros if f in filtros2]
        if not comunes:
            raise SystemExit("Las dos vueltas no tienen filtros completos en comun.")
        valores = np.concatenate([valores[:, [filtros.index(f) for f in comunes]], valores2[:, [filtros2.index(f) for f in comunes]]])
        t, filtros = pd.concat([t, t2.assign(vuelta=2)], ignore_index=True), comunes
    vuelta = t.vuelta.to_numpy()
    clases, posiciones = sorted(t.polaridad.unique()), sorted(t.posicion.unique())
    if len(clases) != 2:
        raise SystemExit(f"Tiene que haber dos polaridades, hay {clases}")
    y, pos = (t.polaridad == clases[1]).to_numpy().astype(int), t.posicion.to_numpy()
    print(f"{len(filtros)} filtros completos. {len(t)} muestras. {a.features * len(tipos)} variables ({a.descripcion}).", flush=True)
    def datos(test, rng):
        en_test = np.isin(pos, test)
        tr, te = ~en_test & (vuelta == 1), en_test & (vuelta == vuelta.max())
        X, receta = features(valores, np.flatnonzero(tr), a.features, rng, tipos)
        return tr, te, X, receta

    if a.loo:
        return evaluar_por_led(a, t, filtros, datos, posiciones, pos, y)

    rng = np.random.default_rng(a.semilla)
    n_test = len(a.test) if a.test else 3
    test = sorted(a.test or rng.choice(posiciones, n_test, replace=False).tolist())
    if len(test) != len(set(test)) or not set(test) < set(posiciones):
        raise SystemExit(f"--test tiene que ser una parte de {posiciones}")
    tr, te, X, receta = datos(test, rng)
    if not np.isfinite(X).all() or any(not tr[r["ref"]] for r in receta):
        raise SystemExit("Revisá los umbrales de las variables.")
    modo = "verificacion" if a.verificar else "rapido" if a.rapido else "completo"
    prefijo = f"{len(filtros):02d}_filtros_{modo}_" + ("dos_vueltas" if a.evaluar else "una_vuelta") + "_" + a.variables
    sal = AQUI / "resultados" / prefijo / datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    sal.mkdir(parents=True, exist_ok=False)
    col = [r["feature"] for r in receta]
    parte = np.select([tr, te], ["train", "test"], "sin usar")
    pd.concat([t[["vuelta","muestra","posicion","polaridad"]].assign(parte=parte),
               pd.DataFrame(X, columns=col)], axis=1).to_csv(sal / "tabla.csv", index=False)
    pd.DataFrame(describir(receta, filtros, t)).to_csv(sal / "features.csv", index=False)
    t[["vuelta","muestra","posicion","polaridad"]+filtros].to_csv(sal/"fotos_utilizadas.csv", index=False)
    print(f"Entrenamiento {tr.sum()} filas. Prueba {te.sum()} filas de los LED {test}.")
    print(f"Tablas en {sal}", flush=True)
    t_datos = time.perf_counter()
    if a.verificar:
        print(f"Lectura y cálculo en {t_datos-INICIO:.2f} s. Verificación sin ejecutar el modelo.")
        return
    print("Cargando TabPFN v3.5 local…", flush=True)
    predecir = tabpfn(a.device, a.estimadores)
    t_modelo = time.perf_counter()
    def correr(test, y, rng):
        tr, te, X, receta = datos(test, rng)
        return tr, te, X, receta, predecir(X[tr], y[tr], X[te])

    # --- la particion pedida
    p = predecir(X[tr], y[tr], X[te])
    primera = time.perf_counter()
    print(f"Primera predicción en {primera-INICIO:.2f} s desde el inicio.",flush=True)
    pred = t.loc[te, ["muestra", "posicion", "polaridad"]].assign(
        prediccion=[clases[int(v >= .5)] for v in p], **{f"prob_{clases[1]}": p.astype(float).round(6)})
    aciertos = int((pred.prediccion == pred.polaridad).sum())
    fijas = int((np.ptp(X, axis=0) < 1e-3).sum())
    nombre = a.dataset.resolve().name + (f"_a_{a.evaluar.resolve().name}" if a.evaluar else "")
    L = [f"# {nombre} · Clasificación de H y V", "",
         "El modelo usó la primera vuelta para entrenar y la segunda para evaluar posiciones nuevas." if a.evaluar else
         "**Resultado preliminar de una sola vuelta.** Los cambios de luz entre tandas pueden explicar los aciertos. Para evaluar la polarización hace falta repetir con una segunda vuelta independiente.", "",
         f"TabPFN v3.5 con {X.shape[1]} variables ({a.descripcion}) de {len(filtros)} filtros. Semilla {a.semilla}.", "",
         f"## Prueba con los LED {', '.join(map(str, test))}", "",
         f"**{aciertos} de {len(p)} aciertos** con {tr.sum()} ejemplos de entrenamiento.", "",
         "| " + " | ".join(pred.columns) + " |", "|" + "---|" * pred.shape[1],
         *["| " + " | ".join([*map(str, f[:-1]),f"{f[-1]:.3f}"]) + " |" for f in pred.itertuples(index=False)], "",
         f"Variables casi constantes · {fijas} de {X.shape[1]}."]
    pred.to_csv(sal / "predicciones.csv", index=False)
    print(f"Prueba principal con los LED {test}. Aciertos {aciertos}/{len(p)}.", flush=True)

    # --- todas las particiones posibles, y el control con etiquetas al azar
    if not a.rapido:
        real, azar, filas = [], [], []
        for indice, s in enumerate(itertools.combinations(posiciones, n_test),1):
            _, te_, _, _, q = correr(s, y, rng)
            real.append(((q >= .5) == y[te_]).mean())
            cambio = dict(zip(posiciones, rng.integers(0, 2, len(posiciones))))      # en cada posicion se intercambian
            yz = y ^ np.array([cambio[v] for v in pos])                              # o no las dos etiquetas
            _, te_, _, _, q = correr(s, yz, rng)
            azar.append(((q >= .5) == yz[te_]).mean())
            filas.append(dict(led_test="-".join(map(str,s)), aciertos=int(round(real[-1]*te_.sum())),
                              aciertos_control=int(round(azar[-1]*te_.sum())), total=int(te_.sum())))
            if indice == 1 or indice % 4 == 0:
                pd.DataFrame(filas).to_csv(sal/"particiones.csv", index=False)
                print(f"{indice} particiones evaluadas con etiquetas reales y mezcladas.",flush=True)
        pd.DataFrame(filas).to_csv(sal/"particiones.csv", index=False)
        real, azar = np.array(real), np.array(azar)
        L += ["", f"## Las {len(real)} particiones posibles ({len(posiciones) - n_test} posiciones para entrenar y {n_test} para evaluar)", "",
              "| Etiquetas | Acierto medio | Peor | Mejor | Particiones con todo bien |", "|---|---|---|---|---|",
              *[f"| {n} | {100 * v.mean():.1f}% | {100 * v.min():.1f}% | {100 * v.max():.1f}% | {(v == 1).sum()} de {len(v)} |"
                for n, v in (("Reales", real), ("Mezcladas (control)", azar))], "",
              "Las particiones comparten muestras y sus resultados están relacionados."]
    tiempos = dict(lectura_y_variables_s=t_datos-INICIO, importar_y_preparar_s=t_modelo-t_datos,
                   primer_fit_s=predecir.medidas[0][0], primera_prediccion_s=predecir.medidas[0][1],
                   hasta_predicciones_s=primera-INICIO, total_s=time.perf_counter()-INICIO,
                   ejecuciones=len(predecir.medidas))
    (sal/"tiempos.json").write_text(json.dumps(tiempos,indent=2), encoding="utf-8")
    L += ["",f"Modelo local en {a.device} con {a.estimadores} estimadores.",
          f"Primera predicción en {primera-INICIO:.2f} s. Ejecución total de {tiempos['total_s']:.2f} s."]
    (sal / "reporte.md").write_text("\n".join(L) + "\n", encoding="utf-8")
    print("\n".join(L) + f"\n\nGuardado en {sal} ({time.time() - t0:.0f} s)")


if __name__ == "__main__":
    main()
