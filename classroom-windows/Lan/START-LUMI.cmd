@echo off
setlocal
title LUMI LAN - Gateway
cd /d "%~dp0"
set NODE_OPTIONS=
set NODE_PATH=
"%~dp0node.exe" "%~dp0start.mjs"
pause
