@echo off
setlocal
cd /d "%~dp0"
set NODE_OPTIONS=
set NODE_PATH=
"%~dp0node.exe" "%~dp0client.mjs"
pause
