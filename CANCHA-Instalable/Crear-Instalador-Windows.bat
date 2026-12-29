@echo off
setlocal
cd /d "%~dp0"
title Crear instalador de CANCHA
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js.
  echo Instala Node.js 22.12 o superior desde https://nodejs.org/ y volve a ejecutar este archivo.
  pause
  exit /b 1
)
for /f "delims=" %%V in ('node -p "process.versions.node"') do set NODEVER=%%V
node -e "const [a,b]=process.versions.node.split('.').map(Number); if(a<22||(a===22&&b<12)) process.exit(1)" >nul 2>nul
if errorlevel 1 (
  echo Tu version de Node.js es %NODEVER%. Se necesita Node.js 22.12 o superior.
  echo Actualizalo desde https://nodejs.org/
  pause
  exit /b 1
)
echo.
echo CANCHA - Generador del instalador de Windows
echo Se descargaran Electron y las herramientas necesarias la primera vez.
echo.
if not exist node_modules (
  echo Instalando dependencias...
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto error
)
echo.
echo Generando instalador .EXE...
call npm run dist:win
if errorlevel 1 goto error
echo.
echo Instalador creado en la carpeta release.
explorer "%~dp0release"
pause
exit /b 0
:error
echo.
echo No se pudo completar la compilacion. Revisa el mensaje anterior y la conexion a internet.
pause
exit /b 1
