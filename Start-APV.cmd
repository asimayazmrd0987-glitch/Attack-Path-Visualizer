@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 and run Start-APV.cmd again.
 pause
 exit /b 1
)
echo Keep this window open. Press Ctrl+C to stop APV.
set PORT=4173
start "" /b powershell.exe -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:4173/'"
node serve.mjs
pause
