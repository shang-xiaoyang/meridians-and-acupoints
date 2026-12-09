@echo off
cd /d "%~dp0"
echo Starting Jingluo 3D Atlas...
start "" "http://127.0.0.1:8080"
node tools\serve.js
pause
