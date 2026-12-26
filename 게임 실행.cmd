@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 exit /b 1
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install Node.js and try again.
  pause
  exit /b 1
)
node server.mjs --open
if errorlevel 1 (
  pause
  exit /b 1
)
exit /b 0
