@echo off
setlocal
cd /d "%~dp0"
title Configurar actualizaciones de CANCHA
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instalalo desde https://nodejs.org/
  pause
  exit /b 1
)
node scripts\configure-github.cjs
if errorlevel 1 goto error
echo.
echo Configuracion terminada.
echo Ahora podes subir esta carpeta a tu repositorio de GitHub.
pause
exit /b 0
:error
echo No se pudo configurar GitHub.
pause
exit /b 1
