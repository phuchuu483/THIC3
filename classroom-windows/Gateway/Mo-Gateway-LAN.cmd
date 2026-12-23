@echo off
setlocal
cd /d "%~dp0"
echo Giu Ket-noi-Lumi.cmd mo tren may hoc sinh.
"%~dp0LumiGateway.exe" --lan
pause
