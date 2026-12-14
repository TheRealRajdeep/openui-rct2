@echo off
cd /d "%~dp0"
call npm run build --silent
node play.js
if errorlevel 1 pause
