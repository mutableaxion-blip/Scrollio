@echo off
rem Opens Hand Kit in the browser of this computer. A browser lets a page use the camera only from
rem an address that starts with https or localhost, so this file starts a tiny server for this folder only.
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8377/
  node tools\serve.mjs 8377
  goto :eof
)
where py >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8377/
  py tools\serve.py 8377
  goto :eof
)
powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1 -Port 8377
