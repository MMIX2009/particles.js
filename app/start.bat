@echo off
REM Seedance VFX Studio - double-click to start on Windows.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it from https://nodejs.org ^(version 20 or newer^), then run this again.
  pause
  exit /b 1
)
start "" http://127.0.0.1:4173
node server.js
pause
