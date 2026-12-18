@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or newer is required. Install it from https://nodejs.org/ 1>&2
  pause
  exit /b 1
)
if not exist "node_modules\" (
  call npm ci --silent
  if errorlevel 1 (
    echo Dependency installation failed. 1>&2
    pause
    exit /b 1
  )
)

rem One-click start: run backend + frontend in their own window, then open
rem the browser automatically as soon as the app answers /api/health.
start "Beauty Clinic CRM (dev)" cmd /k npm run dev

echo Waiting for the app to become ready...
set /a waited=0
:wait
timeout /t 1 /nobreak >nul
set /a waited+=1
node -e "fetch('http://localhost:5173/api/health').then(function (r) { process.exit(r.ok ? 0 : 1); }).catch(function () { process.exit(1); })" >nul 2>nul
if not errorlevel 1 goto ready
if %waited% geq 90 goto failed
goto wait

:ready
start "" http://localhost:5173
exit /b 0

:failed
echo The app did not become ready within 90 seconds.
echo Check the "Beauty Clinic CRM (dev)" window for errors.
start "" http://localhost:5173
pause
exit /b 1
