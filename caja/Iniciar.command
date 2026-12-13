#!/bin/zsh
cd "${0:A:h}" || exit 1
if [[ -x .venv/bin/python ]]; then
  py=.venv/bin/python
elif [[ -x ../work/venv-clasificacion/bin/python ]]; then
  py=../work/venv-clasificacion/bin/python
else
  py=python3
fi
"$py" -B servidor.py || { read -r '?Revisá el mensaje y pulsá Enter para cerrar. '; exit 1; }
