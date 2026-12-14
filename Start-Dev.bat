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
call npm run dev
endlocal
