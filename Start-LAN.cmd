@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Dustfire LAN needs Node.js. Install a supported Node.js LTS from https://nodejs.org/
  echo Then reopen this launcher.
  pause
  exit /b 1
)
if not exist "Dustfire.html" (
  echo Keep Dustfire.html in the same folder as this launcher and relay.cjs.
  pause
  exit /b 1
)
node relay.cjs
if errorlevel 1 pause
