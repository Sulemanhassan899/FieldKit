@echo off
REM Double-click on Windows to open the FieldKit dashboard.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to open the dashboard.
  echo Install Node.js, then double-click this file again.
  pause
  exit /b 1
)
where python >nul 2>nul
if errorlevel 1 (
  where python3 >nul 2>nul
)
node .\open-dashboard.mjs
if errorlevel 1 pause
