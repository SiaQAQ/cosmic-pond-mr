@echo off
cd /d "%~dp0"
where npm >nul 2>nul || (echo Install Node.js 22.12+ with npm first. & pause & exit /b 1)
if not exist node_modules\.bin\vite.cmd call npm ci
if errorlevel 1 (pause & exit /b 1)
call npm run dev
pause
