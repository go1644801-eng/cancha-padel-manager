@echo off
setlocal
cd /d "%~dp0CANCHA-Instalable" || exit /b 1
if not exist "firebase.json" exit /b 1
if not exist "app\pantalla.html" exit /b 1
where firebase >nul 2>nul || (
  echo Instala Firebase CLI y ejecuta firebase login. Consulta PUBLICAR-3.4.3.md.
  pause
  exit /b 1
)
echo Se actualizara todo el sitio del club en Firebase Hosting, incluida la grilla.
choice /C SN /N /M "Publicar en cancha-club-bb371 [S/N]? "
if not "%ERRORLEVEL%"=="1" exit /b 1
call firebase deploy --only hosting --project cancha-club-bb371
if errorlevel 1 (
  echo Fallo la publicacion. Revisa los mensajes anteriores.
  pause
  exit /b 1
)
echo https://cancha-club-bb371.web.app/pantalla.html
pause
