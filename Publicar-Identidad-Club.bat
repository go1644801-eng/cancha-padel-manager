@echo off
setlocal
cd /d "%~dp0CANCHA-Instalable" || exit /b 1
where firebase >nul 2>nul || (
  echo Instala Firebase CLI y ejecuta firebase login.
  pause
  exit /b 1
)
if not exist "firestore.rules" exit /b 1
if not exist "app\club-brand.js" exit /b 1
if not exist "app\icons\club-3mas1.png" exit /b 1
echo Se actualizara Firebase Hosting y las reglas de Firestore.
echo NO se modifican documentos, torneos, jugadores ni el instalador.
echo Si modificaste reglas en Firebase Console, revisalas primero.
echo Lee PERSONALIZACION-CLUB-3.4.4.md antes de confirmar.
choice /C SN /N /M "Confirmas que las reglas actuales coinciden y queres publicar [S/N]? "
if not "%ERRORLEVEL%"=="1" exit /b 1
call firebase deploy --only firestore:rules,hosting --project cancha-club-bb371
if errorlevel 1 (
  echo Fallo el despliegue. Revisa los mensajes anteriores.
  pause
  exit /b 1
)
echo https://cancha-club-bb371.web.app/pantalla.html
pause
