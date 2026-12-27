@echo off
title LOVE YOU ZOHRA! — Local Server
cd /d "%~dp0"
echo Starting LOVE YOU ZOHRA! locally...
start "" http://localhost:8080
node server.js
pause
