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
echo.
echo Esta prueba usa el origen local http://localhost:8765
echo Firebase puede rechazar ese origen aunque el instalador funcione.
echo Para probar el acceso real, usa Crear-Instalador-Windows.bat.
echo Para probar solo la grilla sin iniciar sesion, abre PROBAR-GRILLA.html.
echo No cambies las restricciones de la API solo para abrir esta prueba.
echo.
start "CANCHA" http://localhost:8765/
py -m http.server 8765 --bind 127.0.0.1
