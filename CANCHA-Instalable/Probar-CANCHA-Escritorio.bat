@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Para ejecutar la version de escritorio desde el proyecto necesitas Node.js 22.12 o superior.
 echo Para instalar CANCHA normalmente, usa el archivo Setup.exe que se genera en release.
 pause
 exit /b 1
)
if not exist node_modules call npm ci --no-fund --no-audit
if errorlevel 1 (
  pause
  exit /b 1
)
call npm start
if errorlevel 1 pause
