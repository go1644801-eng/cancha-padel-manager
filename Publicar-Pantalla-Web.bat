@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo   CANCHA - Publicar pantalla web para Smart TV
echo ================================================
echo.
echo Este proceso publica la pagina publica del marcador.
echo Necesitas haber ejecutado antes: npx firebase-tools login
echo y tener acceso al proyecto cancha-club-bb371.
echo.
pause
npx --yes firebase-tools deploy --only hosting
if errorlevel 1 (
  echo.
  echo No se pudo publicar Hosting. Revisa el acceso y el proyecto.
  pause
  exit /b 1
)
echo.
echo Publicacion completada.
echo Enlace del marcador: https://cancha-club-bb371.web.app/pantalla.html?board=current
echo.
pause
