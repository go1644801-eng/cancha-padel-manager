@echo off
setlocal
cd /d "%~dp0app"
where py >nul 2>nul
if errorlevel 1 (
  echo Para probar la version web local necesitas Python 3.
  echo Descargalo desde https://www.python.org/downloads/
  pause
  exit /b 1
)
start "CANCHA" http://localhost:8765/
py -m http.server 8765 --bind 127.0.0.1
