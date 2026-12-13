@echo off
cd /d "%~dp0"
set PYTHONUTF8=1
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" -B servidor.py
) else (
  py -3 -B servidor.py
)
if errorlevel 1 pause
