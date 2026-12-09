@echo off
setlocal
cd /d "%~dp0"
set "PORT=4173"

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo Python 3 is required to run the StudySprint local server.
  echo Install it from https://www.python.org/downloads/ and try again.
  echo.
  pause
  exit /b 1
)

echo Starting StudySprint at http://localhost:%PORT% ...
start "StudySprint Local Server" cmd /k python -m http.server %PORT% --bind 127.0.0.1
timeout /t 1 /nobreak >nul
start "" "http://localhost:%PORT%/"
exit /b 0
