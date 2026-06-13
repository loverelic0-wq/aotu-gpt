@echo off
setlocal
chcp 65001 >nul
title aotu-gpt

cd /d "%~dp0"

set "HOST=localhost"
set "PORT=4800"

if not exist package.json (
  echo [ERROR] package.json not found. Put this .cmd in the project root.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install Node.js LTS: https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm not found. Reinstall Node.js LTS.
  pause
  exit /b 1
)

if not exist .env (
  if exist .env.example (
    copy .env.example .env >nul
    echo [INFO] Created .env from .env.example
  )
)

if not exist node_modules (
  echo [INFO] First run: installing dependencies ^(~30s^)...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed
    pause
    exit /b 1
  )
)

rem read PORT from .env (match only the PORT= line, ignore comments)
for /f "usebackq tokens=2 delims==" %%A in (`findstr /b /i "PORT=" .env`) do set "PORT=%%A"

set "APP_URL=http://%HOST%:%PORT%"
echo.
echo ===================================
echo  aotu-gpt workbench starting...
echo  URL: %APP_URL%
echo  Tip: open the page, click the Settings button to enter API Key / model.
echo  Close this window = stop server
echo ===================================
echo.

start "" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 3; Start-Process '%APP_URL%'"
call npm run dev

echo.
echo Server stopped.
pause
